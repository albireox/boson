/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: files.rs
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

//! Access to the files that the actors create, such as the images of the guider.
//!
//! The actors only report the path of the files, which are available in a web server at
//! each observatory. The address of the server is in the configuration, so the front-end
//! cannot use these functions to access anything else.

use std::time::Duration;

use anyhow::{Context, Result, bail, ensure};
use reqwest::Url;
use serde::Deserialize;

use crate::store::Store;

const CONNECT_TIMEOUT: Duration = Duration::from_secs(10);
const TIMEOUT: Duration = Duration::from_secs(60);

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct FileServer {
    http_host: String,
    http_port: u16,
}

/// The URL of a file.
pub fn url(store: &Store, path: &str) -> Result<Url> {
    let server: FileServer = store
        .get_as("connection")
        .context("the web server is not configured")?;
    file_url(&server, path)
}

fn file_url(server: &FileServer, path: &str) -> Result<Url> {
    let mut url = Url::parse(&format!(
        "http://{}:{}",
        server.http_host, server.http_port
    ))
    .context("the address of the web server is not valid")?;
    ensure!(
        url.host_str()
            .is_some_and(|host| host == server.http_host.to_lowercase())
            && url.path() == "/",
        "the address of the web server is not valid"
    );
    // This also escapes the characters that are not valid in a path.
    url.set_path(path);
    Ok(url)
}

/// The URL of a link to any web page. The messages of other users can have links, so it
/// cannot be used to open a file or a program.
pub fn link_url(link: &str) -> Result<Url> {
    let url = Url::parse(link).context("the link is not valid")?;
    ensure!(
        matches!(url.scheme(), "http" | "https"),
        "only links to web pages can be opened"
    );
    Ok(url)
}

/// Creates an HTTP client.
pub fn client(timeout: Duration) -> Result<reqwest::Client> {
    // The plugin for the updates enables TLS in `reqwest`, which then needs to know the
    // implementation, even for HTTP. Use the same one as the plugin, to not
    // include two. It fails if there is one already.
    #[allow(deprecated)]
    let _ = rustls::crypto::ring::default_provider().install_default();
    Ok(reqwest::Client::builder()
        .connect_timeout(CONNECT_TIMEOUT)
        .timeout(timeout)
        .build()?)
}

/// Downloads a file.
pub async fn fetch(url: Url) -> Result<Vec<u8>> {
    let response = client(TIMEOUT)?
        .get(url.clone())
        .send()
        .await
        .with_context(|| format!("failed to get {url}"))?;
    if !response.status().is_success() {
        bail!("failed to get {url}: {}", response.status());
    }
    Ok(response.bytes().await?.into())
}

/// Shows an image in a running DS9, in a new frame. `xpaset` is the path of the program
/// used to control it.
pub fn open_in_ds9(xpaset: &str, url: &Url) -> Result<()> {
    for command in [["frame", "new"], ["url", url.as_str()]] {
        let output = std::process::Command::new(xpaset)
            .args(["-p", "ds9"])
            .args(command)
            .output()
            .with_context(|| format!("failed to run {xpaset}"))?;
        if !output.status.success() {
            bail!(
                "DS9 is not available: {}",
                String::from_utf8_lossy(&output.stderr).trim()
            );
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use tokio::io::{AsyncReadExt, AsyncWriteExt};
    use tokio::net::TcpListener;

    use super::*;

    fn server(host: &str, port: u16) -> FileServer {
        FileServer {
            http_host: host.into(),
            http_port: port,
        }
    }

    #[test]
    fn only_opens_links_to_web_pages() {
        for link in ["https://www.sdss.org/a?b=c#d", "http://localhost:8080/"] {
            assert_eq!(link_url(link).unwrap().as_str(), link);
        }
        for link in [
            "file:///etc/passwd",
            "ssh://host",
            "javascript:alert(1)",
            "/usr/bin/true",
            "https://",
            "",
        ] {
            assert!(link_url(link).is_err(), "{link}");
        }
    }

    #[test]
    fn only_uses_the_configured_server() {
        let url = |path| {
            file_url(&server("hub.example", 8080), path)
                .unwrap()
                .to_string()
        };
        assert_eq!(
            url("/data/gcam/gimg 1.fits"),
            "http://hub.example:8080/data/gcam/gimg%201.fits"
        );
        assert_eq!(
            url("data/a.pdf"),
            "http://hub.example:8080/data/a.pdf"
        );
        assert!(url("//other.example/a").starts_with("http://hub.example:8080/"));
        assert!(url("http://other.example/a?b#c").starts_with("http://hub.example:8080/"));

        for host in ["", "user@other", "other/path", "a b"] {
            assert!(
                file_url(&server(host, 80), "/a").is_err(),
                "{host:?}"
            );
        }
    }

    #[tokio::test]
    async fn downloads_files() {
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let port = listener.local_addr().unwrap().port();
        tokio::spawn(async move {
            while let Ok((mut stream, _)) = listener.accept().await {
                let mut request = [0; 1024];
                let size = stream.read(&mut request).await.unwrap();
                let status = if request[..size].starts_with(b"GET /file ") {
                    "200 OK"
                } else {
                    "404 Not Found"
                };
                let response = format!(
                    "HTTP/1.1 {status}\r\nContent-Length: 4\r\nConnection: close\r\n\r\nFITS"
                );
                stream.write_all(response.as_bytes()).await.unwrap();
            }
        });

        let url = |path| file_url(&server("127.0.0.1", port), path).unwrap();
        assert_eq!(fetch(url("/file")).await.unwrap(), b"FITS");
        let error = fetch(url("/other")).await.unwrap_err().to_string();
        assert!(error.contains("404"), "{error}");
    }

    #[test]
    fn reports_errors_from_ds9() {
        let url = Url::parse("http://hub.example/a.fits").unwrap();
        assert!(open_in_ds9("true", &url).is_ok());
        assert!(open_in_ds9("false", &url).is_err());
        assert!(open_in_ds9("/does/not/exist", &url).is_err());
    }
}
