#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
use reqwest::{Client, Method};
mod update;
mod images;
use serde::Serialize;
use tauri_plugin_opener::OpenerExt;

const SERVICE: &str = "RSS Discord Bridge Next";
const MAX_BODY: usize = 12 * 1024 * 1024;

#[derive(Serialize)]
struct Reply { status: u16, body: String }
fn valid_repo(repo: &str) -> bool {
    let parts: Vec<_> = repo.split('/').collect();
    parts.len() == 2 && parts.iter().all(|p| !p.is_empty() && *p != "." && *p != ".." && p.len() <= 100 && p.bytes().all(|c| c.is_ascii_alphanumeric() || b"-_.".contains(&c)))
}
fn entry(repo: &str) -> Result<keyring::Entry, String> {
    if !valid_repo(repo) { return Err("Dépôt invalide (propriétaire/nom).".into()); }
    keyring::Entry::new(SERVICE, &repo.to_ascii_lowercase()).map_err(|_| "Gestionnaire d’identifiants indisponible.".into())
}
fn allowed(method: &str, path: &str) -> bool {
    match (method, path) {
        ("GET", "/contents/config/live.json?ref=main" | "/contents/status.json?ref=runtime" | "/actions/secrets/public-key" | "/actions/workflows/manual-send.yml/runs?event=workflow_dispatch&per_page=30" | "/actions/workflows/image-check.yml/runs?event=workflow_dispatch&per_page=30") => true,
        ("PUT", "/contents/config/live.json") | ("POST", "/actions/workflows/test-destination.yml/dispatches" | "/actions/workflows/collect.yml/dispatches" | "/actions/workflows/manual-send.yml/dispatches" | "/actions/workflows/image-check.yml/dispatches") => true,
        ("GET", p) => p.strip_prefix("/actions/secrets?per_page=100&page=").and_then(|s| s.parse::<u8>().ok()).is_some_and(|n| (1..=10).contains(&n)),
        ("PUT", p) => p.strip_prefix("/actions/secrets/DISCORD_WEBHOOK_").is_some_and(|s| !s.is_empty() && s.len() <= 128 && s.bytes().all(|c| c.is_ascii_uppercase() || c.is_ascii_digit() || c == b'_')),
        _ => false,
    }
}
async fn send(client: &Client, repo: &str, method: &str, path: &str, body: Option<String>, token: Option<&str>) -> Result<Reply, String> {
    if !valid_repo(repo) || !allowed(method, path) || body.as_ref().is_some_and(|b| b.len() > MAX_BODY) { return Err("Requête non autorisée.".into()); }
    if method != "GET" && token.is_none() { return Err("Connectez GitHub.".into()); }
    let accept = if path == "/contents/status.json?ref=runtime" { "application/vnd.github.raw+json" } else { "application/vnd.github+json" };
    let mut request = client.request(Method::from_bytes(method.as_bytes()).map_err(|_| "Méthode invalide")?, format!("https://api.github.com/repos/{repo}{path}"))
        .header("Accept", accept).header("X-GitHub-Api-Version", "2022-11-28").header("User-Agent", "RSS-Discord-Bridge-Next-Desktop");
    if let Some(t) = token { request = request.bearer_auth(t); }
    if let Some(b) = body { request = request.header("Content-Type", "application/json").body(b); }
    let mut response = request.send().await.map_err(|_| "GitHub inaccessible.".to_string())?;
    let status = response.status().as_u16();
    let mut data = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(|_| "Réponse GitHub interrompue.")? {
        if data.len() + chunk.len() > MAX_BODY { return Err("Réponse GitHub trop volumineuse.".into()); }
        data.extend_from_slice(&chunk);
    }
    Ok(Reply { status, body: String::from_utf8_lossy(&data).into_owned() })
}
#[tauri::command]
async fn github_connect(client: tauri::State<'_, Client>, repo: String, token: String) -> Result<Reply, String> {
    if token.len() > 1024 || token.is_empty() || token.chars().any(|c| c.is_whitespace() || c.is_control()) { return Err("Jeton invalide.".into()); }
    let credential = entry(&repo)?;
    let answer = send(&client, &repo, "GET", "/contents/config/live.json?ref=main", None, Some(&token)).await?;
    if answer.status == 200 { credential.set_password(&token).map_err(|_| "Impossible d’enregistrer le jeton dans le gestionnaire Windows.")?; }
    Ok(answer)
}
#[tauri::command]
fn github_has_token(repo: String) -> Result<bool, String> {
    match entry(&repo)?.get_password() { Ok(_) => Ok(true), Err(keyring::Error::NoEntry) => Ok(false), Err(_) => Err("Gestionnaire d’identifiants indisponible.".into()) }
}
#[tauri::command]
fn github_disconnect(repo: String) -> Result<(), String> {
    match entry(&repo)?.delete_credential() { Ok(()) | Err(keyring::Error::NoEntry) => Ok(()), Err(_) => Err("Impossible de supprimer le jeton local.".into()) }
}
#[tauri::command]
async fn github_request(client: tauri::State<'_, Client>, repo: String, method: String, path: String, body: Option<String>, authenticated: bool) -> Result<Reply, String> {
    let token = if authenticated { Some(entry(&repo)?.get_password().map_err(|_| "Jeton absent. Connectez GitHub.")?) } else { None };
    send(&client, &repo, &method, &path, body, token.as_deref()).await
}
#[tauri::command]
async fn load_public_image(url: String) -> Result<String, String> {
    images::data_url(&url).await
}
#[tauri::command]
fn open_link(app: tauri::AppHandle, url: String) -> Result<(), String> {
    let u = reqwest::Url::parse(&url).map_err(|_| "Lien invalide.")?;
    if !matches!(u.scheme(), "https" | "http") || u.host_str().is_none() || !u.username().is_empty() || u.password().is_some() { return Err("Lien interdit.".into()); }
    app.opener().open_url(url, None::<&str>).map_err(|_| "Impossible d’ouvrir le lien.".into())
}
fn main() {
    if update::apply_if_requested() { return; }
    let client = Client::builder().redirect(reqwest::redirect::Policy::none()).timeout(std::time::Duration::from_secs(30)).build().expect("HTTP client");
    tauri::Builder::default().manage(client).plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![github_connect, github_has_token, github_disconnect, github_request, load_public_image, open_link, update::check_update, update::install_update])
        .run(tauri::generate_context!()).expect("application startup");
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn routes_are_restricted() {
        assert!(allowed("GET", "/contents/status.json?ref=runtime"));
        assert!(allowed("POST", "/actions/workflows/manual-send.yml/dispatches"));
        assert!(allowed("POST", "/actions/workflows/image-check.yml/dispatches"));
        assert!(!allowed("POST", "/actions/workflows/other.yml/dispatches"));
        assert!(allowed("GET", "/actions/workflows/manual-send.yml/runs?event=workflow_dispatch&per_page=30"));
        assert!(!allowed("GET", "/actions/workflows/other.yml/runs?event=workflow_dispatch&per_page=30"));
        assert!(allowed("PUT", "/actions/secrets/DISCORD_WEBHOOK_FOUNDRY"));
        assert!(!allowed("PUT", "/actions/secrets/OTHER_SECRET"));
        assert!(!allowed("GET", "/../../user"));
        assert!(!valid_repo("a/../b"));
    }
}
