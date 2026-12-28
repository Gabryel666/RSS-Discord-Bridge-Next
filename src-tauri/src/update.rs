use reqwest::Client;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use semver::Version;
use std::{fs, time::{Duration, SystemTime, UNIX_EPOCH}};

const REPO: &str = "Gabryel666/RSS-Discord-Bridge-Next";
const ASSET: &str = "RSS-Discord-Bridge-Next-Windows-x64.exe";
const LIMIT: usize = 50 * 1024 * 1024;

#[derive(Deserialize)]
struct Release { tag_name: String, draft: bool, prerelease: bool, body: Option<String>, assets: Vec<Asset> }
#[derive(Deserialize)]
struct Asset { id: u64, name: String, size: usize, digest: Option<String> }
#[derive(Serialize)]
pub struct Update { current: String, latest: Option<String>, status: String, notes: String }

fn auth(request: reqwest::RequestBuilder, token: Option<&str>) -> reqwest::RequestBuilder {
    match token { Some(t) => request.bearer_auth(t), None => request }
}
fn credential() -> Option<String> { super::entry(REPO).ok()?.get_password().ok() }
fn version(tag: &str) -> Option<Version> { Version::parse(tag.strip_prefix('v')?).ok() }
fn valid_digest(digest: &str) -> bool {
    digest.strip_prefix("sha256:").is_some_and(|s| s.len() == 64 && s.bytes().all(|b| b.is_ascii_hexdigit()))
}
fn eligible(release: &Release, current: &Version) -> bool {
    !release.draft && !release.prerelease && version(&release.tag_name).is_some_and(|v| v > *current)
}
async fn latest_release(client: &Client) -> Result<Option<Release>, String> {
    let token = credential();
    let url = format!("https://api.github.com/repos/{REPO}/releases/latest");
    let request = || client.get(&url).header("Accept", "application/vnd.github+json").header("User-Agent","RSS-Discord-Bridge-Next");
    let mut r = auth(request(),token.as_deref()).send().await.map_err(|_| "Impossible de joindre GitHub.")?;
    if token.is_some() && matches!(r.status().as_u16(),401|403|404) {
        r=request().send().await.map_err(|_| "Impossible de joindre GitHub.")?;
    }
    if r.status().as_u16() == 404 { return Ok(None); }
    if !r.status().is_success() { return Err(format!("GitHub : HTTP {}",r.status().as_u16())); }
    if r.content_length().is_some_and(|n| n > 1024*1024) { return Err("Réponse de version trop volumineuse.".into()); }
    let mut bytes=Vec::new();
    while let Some(chunk)=r.chunk().await.map_err(|_|"Réponse GitHub interrompue.")? {
        if bytes.len()+chunk.len()>1024*1024{return Err("Réponse de version trop volumineuse.".into());}
        bytes.extend_from_slice(&chunk);
    }
    serde_json::from_slice(&bytes).map(Some).map_err(|_| "Version GitHub invalide.".into())
}
fn asset_index(release: &Release)->Option<usize>{
    release.assets.iter().position(|a| a.name == ASSET && a.size > 0 && a.size <= LIMIT && a.digest.as_deref().is_some_and(valid_digest))
}
async fn find(client: &Client) -> Result<Option<(Release, Asset)>, String> {
    let Some(mut release)=latest_release(client).await? else{return Ok(None)};
    let current=Version::parse(env!("CARGO_PKG_VERSION")).map_err(|_|"Version locale invalide.")?;
    if !eligible(&release,&current){return Ok(None);}
    let index=asset_index(&release).ok_or("La nouvelle version ne dispose pas encore d’un exécutable Windows vérifiable.")?;
    let asset=release.assets.swap_remove(index);Ok(Some((release,asset)))
}
#[tauri::command]
pub async fn check_update(client: tauri::State<'_, Client>) -> Result<Update,String> {
    let current=Version::parse(env!("CARGO_PKG_VERSION")).map_err(|_|"Version locale invalide.")?;
    let Some(r)=latest_release(&client).await? else{return Ok(Update{current:current.to_string(),latest:None,status:"unavailable".into(),notes:String::new()})};
    let status=if eligible(&r,&current) {if asset_index(&r).is_some(){"available"}else{"incomplete"}}else{"current"};
    Ok(Update{current:current.to_string(),latest:Some(r.tag_name),status:status.into(),notes:r.body.unwrap_or_default().chars().take(5000).collect()})
}
fn allowed_redirect(u: &reqwest::Url) -> bool {
    u.scheme()=="https" && u.port().is_none() && u.username().is_empty() && u.password().is_none()
    && matches!(u.host_str(),Some("release-assets.githubusercontent.com"|"objects.githubusercontent.com"|"github-releases.githubusercontent.com"))
}
async fn download(client: &Client, asset: &Asset) -> Result<Vec<u8>,String> {
    let token=credential();
    let url=format!("https://api.github.com/repos/{REPO}/releases/assets/{}",asset.id);
    let request=||client.get(&url).header("Accept","application/octet-stream").header("User-Agent","RSS-Discord-Bridge-Next");
    let mut r=auth(request(),token.as_deref()).send().await.map_err(|_|"Téléchargement impossible.")?;
    if token.is_some()&&matches!(r.status().as_u16(),401|403|404){r=request().send().await.map_err(|_|"Téléchargement impossible.")?;}
    if r.status().is_redirection() {
        let u=reqwest::Url::parse(r.headers().get("location").and_then(|v|v.to_str().ok()).ok_or("Redirection invalide.")?).map_err(|_|"Redirection invalide.")?;
        if !allowed_redirect(&u){return Err("Destination de téléchargement non autorisée.".into());}
        // Never forward credentials to the CDN.
        r=client.get(u).send().await.map_err(|_|"Téléchargement interrompu.")?;
    }
    if !r.status().is_success(){return Err(format!("Téléchargement GitHub : HTTP {}",r.status().as_u16()));}
    let mut bytes=Vec::new();
    while let Some(chunk)=r.chunk().await.map_err(|_|"Téléchargement interrompu.")? {
        if bytes.len()+chunk.len()>asset.size||bytes.len()+chunk.len()>LIMIT{return Err("Taille de fichier inattendue.".into());}
        bytes.extend_from_slice(&chunk);
    }
    let actual=format!("sha256:{:x}",Sha256::digest(&bytes));
    if bytes.len()!=asset.size||!asset.digest.as_deref().is_some_and(|d| d.eq_ignore_ascii_case(&actual)){return Err("Le contrôle d’intégrité SHA-256 a échoué.".into());}
    Ok(bytes)
}
fn nonce()->u128{SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_nanos()}
#[tauri::command]
pub async fn install_update(app: tauri::AppHandle,client: tauri::State<'_,Client>, expected_version:String)->Result<(),String>{
    let (release,asset)=find(&client).await?.ok_or("Vous disposez déjà de la dernière version.")?;
    if release.tag_name!=expected_version{return Err("La version a changé. Vérifiez de nouveau les mises à jour.".into());}
    let bytes=download(&client,&asset).await?;
    let target=std::env::current_exe().map_err(|_|"Impossible de trouver l’application.")?;
    let parent=target.parent().ok_or("Dossier d’application introuvable.")?;
    let staging=parent.join(format!(".rdb-update-{}",nonce()));
    fs::create_dir(&staging).map_err(|_|"Le dossier de l’application n’est pas accessible en écriture.")?;
    let helper=staging.join(ASSET);
    if fs::write(&helper,bytes).is_err(){let _=fs::remove_dir_all(&staging);return Err("Impossible d’enregistrer la mise à jour.".into());}
    if std::process::Command::new(&helper).arg("--apply-update").arg(&target).spawn().is_err(){let _=fs::remove_dir_all(&staging);return Err("Impossible de démarrer la mise à jour.".into());}
    app.exit(0);
    Ok(())
}
fn tell_error(message:&str) {
    #[cfg(windows)] {
        #[link(name="user32")]
        extern "system" { fn MessageBoxW(hwnd: isize,text:*const u16,caption:*const u16,flags:u32)->i32; }
        let text:Vec<u16>=message.encode_utf16().chain(Some(0)).collect();
        let caption:Vec<u16>="RSS Discord Bridge Next".encode_utf16().chain(Some(0)).collect();
        unsafe{MessageBoxW(0,text.as_ptr(),caption.as_ptr(),0x10);}
    }
    #[cfg(not(windows))] eprintln!("{message}");
}
pub fn apply_if_requested()->bool{
    let mut args=std::env::args_os().skip(1);
    if args.next().as_deref()!=Some(std::ffi::OsStr::new("--apply-update")){return false;}
    let result=(||->Result<(),String>{
        let target=std::path::PathBuf::from(args.next().ok_or("Application introuvable.")?);
        let me=std::env::current_exe().map_err(|_|"Fichier de mise à jour introuvable.")?;
        let stage=me.parent().ok_or("Dossier temporaire introuvable.")?;
        if !target.is_absolute()||target.extension().and_then(|s|s.to_str()).map(|s|s.to_ascii_lowercase()).as_deref()!=Some("exe")||
           stage.parent()!=target.parent()||!stage.file_name().and_then(|s|s.to_str()).is_some_and(|s|s.starts_with(".rdb-update-")){return Err("Chemin de mise à jour invalide.".into());}
        let replacement=stage.join("replacement.exe");
        fs::copy(&me,&replacement).map_err(|_|"Impossible de préparer le remplacement.")?;
        let backup=target.with_extension(format!("previous-{}.exe",nonce()));
        let mut moved=false;
        for _ in 0..60 {
            if fs::rename(&target,&backup).is_ok(){moved=true;break;}
            std::thread::sleep(Duration::from_millis(500));
        }
        if !moved{return Err("Impossible de remplacer l’ancienne version. Relancez l’application et réessayez.".into());}
        if fs::rename(&replacement,&target).is_err(){let _=fs::rename(&backup,&target);return Err("Remplacement impossible ; ancienne version conservée.".into());}
        if std::process::Command::new(&target).spawn().is_err(){
            let _=fs::remove_file(&target);let _=fs::rename(&backup,&target);
            return Err("Redémarrage impossible. Relancez l’ancienne version.".into());
        }
        // Keep the previous executable as a rollback; the running helper may remain in its staging folder.
        Ok(())
    })();
    if let Err(e)=result{tell_error(&e);}
    true
}
#[cfg(test)]
mod tests{
 use super::*;
 #[test]fn validates_release_redirect_and_digest(){
  assert!(allowed_redirect(&reqwest::Url::parse("https://release-assets.githubusercontent.com/a?sig=x").unwrap()));
  assert!(!allowed_redirect(&reqwest::Url::parse("https://release-assets.githubusercontent.com.evil.example/a").unwrap()));
  assert!(valid_digest(&format!("sha256:{}","a".repeat(64))));
  assert!(!valid_digest("sha256:bad"));
  assert!(version("v0.5.10").unwrap()>version("v0.5.9").unwrap());
 }
}
