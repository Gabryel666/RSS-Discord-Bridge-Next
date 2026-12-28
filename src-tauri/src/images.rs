use base64::{engine::general_purpose::STANDARD, Engine};
use reqwest::{Client, Url};
use std::net::{IpAddr, SocketAddr, ToSocketAddrs};
use std::time::Duration;

const MAX_IMAGE: usize = 3 * 1024 * 1024;

fn public_ip(ip: IpAddr) -> bool {
    match ip {
        IpAddr::V4(v) => {
            let [a,b,c,_] = v.octets();
            !(a == 0 || a == 10 || a == 127 || a >= 224 ||
              (a == 100 && (64..=127).contains(&b)) || (a == 169 && b == 254) ||
              (a == 172 && (16..=31).contains(&b)) || (a == 192 && b == 168) ||
              (a == 192 && b == 0 && (c == 0 || c == 2)) ||
              (a == 192 && b == 88 && c == 99) || (a == 198 && (b == 18 || b == 19)) ||
              (a == 198 && b == 51 && c == 100) || (a == 203 && b == 0 && c == 113))
        }
        IpAddr::V6(v) => {
            let s = v.segments();
            // Only global unicast; exclude transition, special-purpose and documentation ranges.
            (s[0] & 0xe000) == 0x2000 && s[0] != 0x2002 && s[0] != 0x3fff &&
              !(s[0] == 0x2001 && (s[1] < 0x0200 || s[1] == 0x0db8))
        }
    }
}

fn checked_url(raw: &str) -> Result<Url, String> {
    if raw.len() > 2048 { return Err("Adresse image trop longue.".into()); }
    let u = Url::parse(raw).map_err(|_| "Adresse image invalide.")?;
    let host = u.host_str().ok_or("Hôte absent.")?;
    if u.scheme() != "https" || u.port_or_known_default() != Some(443) ||
      !u.username().is_empty() || u.password().is_some() ||
      !host.contains('.') || host.starts_with('[') || host.parse::<IpAddr>().is_ok() ||
      ["localhost","local","internal","test","lan","home"].iter().any(|s| host == *s || host.ends_with(&format!(".{s}"))) {
        return Err("Seules les images HTTPS publiques sont autorisées.".into());
    }
    Ok(u)
}

fn image_type(bytes: &[u8]) -> Option<&'static str> {
    if bytes.starts_with(&[0xff,0xd8,0xff]) { Some("image/jpeg") }
    else if bytes.starts_with(&[137,80,78,71,13,10,26,10]) { Some("image/png") }
    else if bytes.starts_with(b"GIF87a") || bytes.starts_with(b"GIF89a") { Some("image/gif") }
    else if bytes.len() >= 12 && &bytes[..4] == b"RIFF" && &bytes[8..12] == b"WEBP" { Some("image/webp") }
    else if bytes.len() >= 12 && &bytes[4..8] == b"ftyp" && (&bytes[8..12] == b"avif" || &bytes[8..12] == b"avis") { Some("image/avif") }
    else { None }
}

pub async fn download(raw: &str) -> Result<(Vec<u8>, &'static str), String> {
    let mut u = checked_url(raw)?;
    for _ in 0..4 {
        let host = u.host_str().ok_or("Hôte absent.")?.to_owned();
        let name = host.clone();
        let addresses: Vec<SocketAddr> = tauri::async_runtime::spawn_blocking(move || (name.as_str(),443).to_socket_addrs().map(|a| a.collect::<Vec<_>>()))
            .await.map_err(|_| "DNS indisponible.")?.map_err(|_| "DNS indisponible.")?;
        if addresses.is_empty() || addresses.iter().any(|a| !public_ip(a.ip())) { return Err("Adresse réseau privée ou réservée interdite.".into()); }
        let client = Client::builder().no_proxy().https_only(true).redirect(reqwest::redirect::Policy::none())
          .resolve_to_addrs(&host,&addresses).timeout(Duration::from_secs(12)).connect_timeout(Duration::from_secs(6))
          .user_agent("RSS-Discord-Bridge-Next/0.6 (+https://github.com/Gabryel666/RSS-Discord-Bridge-Next)")
          .build().map_err(|_| "Client image indisponible.")?;
        let mut r = client.get(u.clone()).header("Accept","image/avif,image/webp,image/png,image/jpeg,image/gif").send().await.map_err(|_| "Image inaccessible depuis cet appareil.")?;
        if matches!(r.status().as_u16(),301|302|303|307|308) {
            let loc = r.headers().get("location").and_then(|v| v.to_str().ok()).ok_or("Redirection invalide.")?;
            u = checked_url(u.join(loc).map_err(|_| "Redirection invalide.")?.as_str())?; continue;
        }
        if !r.status().is_success() { return Err(format!("Image indisponible (HTTP {}).",r.status().as_u16())); }
        if r.content_length().is_some_and(|n| n > MAX_IMAGE as u64) { return Err("Image trop volumineuse.".into()); }
        let mut bytes=Vec::new();
        while let Some(chunk)=r.chunk().await.map_err(|_| "Image interrompue.")? {
            if bytes.len()+chunk.len()>MAX_IMAGE { return Err("Image trop volumineuse.".into()); }
            bytes.extend_from_slice(&chunk);
        }
        let mime=image_type(&bytes).ok_or("Format image non reconnu.")?;
        return Ok((bytes,mime));
    }
    Err("Trop de redirections.".into())
}

pub async fn data_url(raw: &str) -> Result<String, String> {
    let (bytes,mime)=download(raw).await?;
    Ok(format!("data:{mime};base64,{}",STANDARD.encode(bytes)))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn rejects_private_and_reserved_addresses() {
        for ip in ["127.0.0.1","10.0.0.1","192.168.1.1","100.64.0.1","169.254.169.254","198.18.0.1","::1","fc00::1","::ffff:127.0.0.1","2001:db8::1","2002::1","3fff::1"] { assert!(!public_ip(ip.parse().unwrap()),"{ip}"); }
        assert!(public_ip("8.8.8.8".parse().unwrap()));assert!(public_ip("2606:4700::1111".parse().unwrap()));
        for url in ["https://127.0.0.1/a","https://user:pass@example.org/a","http://example.org/a","https://example.org:8443/a","https://foo.local/a"] { assert!(checked_url(url).is_err(),"{url}"); }
    }
    #[test] fn only_raster_media_is_supported() {
        assert_eq!(image_type(&[0xff,0xd8,0xff,0]),Some("image/jpeg"));
        assert_eq!(image_type(b"<svg xmlns='http://www.w3.org/2000/svg'>"),None);
        assert_eq!(image_type(b"<html>not an image</html>"),None);
    }
    // Real public image test, deliberately opt-in (not executed by the ordinary unit suite).
    #[test] #[ignore] fn live_grog_image_download() {
        let result=tauri::async_runtime::block_on(download("https://www.legrog.org/visuels/homepage/category/5.jpg")).unwrap();
        assert_eq!(result.1,"image/jpeg");assert!(result.0.len()>1000);
        println!("Image JPEG du Grog téléchargée : {} octets",result.0.len());
    }
}
