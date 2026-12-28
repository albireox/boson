/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-27
 *  @Filename: clock.rs
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

//! The error of the clock of the computer. Some of those at the observatories are in TAI
//! instead of UTC, so the time is compared with that of a public server.

use std::net::SocketAddr;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use anyhow::{Context, Result, bail, ensure};
use reqwest::header::DATE;
use time::{Date, Month, Time};
use tokio::net::{UdpSocket, lookup_host};
use tokio::sync::Mutex;
use tokio::time::timeout;

use crate::files;

const NTP_SERVERS: [&str; 2] = ["pool.ntp.org:123", "time.cloudflare.com:123"];
/// Used if NTP is blocked, since all the replies of a web server have the date. This one is
/// never cached. Those of GitHub are, so their date can be several seconds old.
const WEB_SERVER: &str = "https://www.cloudflare.com/cdn-cgi/trace";
const NTP_TIMEOUT: Duration = Duration::from_secs(2);
const WEB_TIMEOUT: Duration = Duration::from_secs(5);
/// How long a measurement is used.
const VALIDITY: Duration = Duration::from_secs(3600);

const NTP_SIZE: usize = 48;
/// Version 4, sent by a client.
const NTP_REQUEST: u8 = 0x23;
/// Seconds between 1900, used by NTP, and 1970.
const NTP_EPOCH: f64 = 2_208_988_800.0;

struct Measurement {
    offset: f64,
    at: Instant,
}

/// The last measurement, which is the same for all the windows.
#[derive(Default)]
pub struct Clock(Mutex<Option<Measurement>>);

impl Clock {
    /// The seconds to add to the clock of the computer to get the UTC time, or `None` if no
    /// server has replied since the application started.
    pub async fn offset(&self) -> Option<f64> {
        // Kept while measuring, so that the other windows wait for the same measurement.
        let mut last = self.0.lock().await;
        if let Some(measurement) = last.as_ref()
            && measurement.at.elapsed() < VALIDITY
        {
            return Some(measurement.offset);
        }
        match measure().await {
            Ok(offset) => {
                log::info!("The offset of the clock is {offset:.3} s");
                *last = Some(Measurement {
                    offset,
                    at: Instant::now(),
                });
            }
            Err(error) => log::warn!("Failed checking the clock: {error:#}"),
        }
        last.as_ref().map(|measurement| measurement.offset)
    }
}

async fn measure() -> Result<f64> {
    for server in NTP_SERVERS {
        match timeout(NTP_TIMEOUT, query_ntp(server)).await {
            Ok(Ok(offset)) => return Ok(offset),
            Ok(Err(error)) => log::debug!("No time from {server}: {error:#}"),
            Err(_) => log::debug!("No time from {server}: timeout"),
        }
    }
    query_web(WEB_SERVER).await
}

fn now() -> f64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs_f64()
}

async fn query_ntp(server: &str) -> Result<f64> {
    let addresses: Vec<SocketAddr> = lookup_host(server).await?.collect();
    // Many networks do not have IPv6.
    let address = addresses
        .iter()
        .find(|address| address.is_ipv4())
        .or(addresses.first())
        .context("the server does not have an address")?;
    let local = if address.is_ipv4() {
        "0.0.0.0:0"
    } else {
        "[::]:0"
    };
    let socket = UdpSocket::bind(local).await?;
    socket.connect(address).await?;

    // The server returns it, which identifies the reply. It does not need to be the time.
    let id = *uuid::Uuid::new_v4().as_bytes();
    let mut request = [0; NTP_SIZE];
    request[0] = NTP_REQUEST;
    request[40..].copy_from_slice(&id[..8]);

    let sent = now();
    let start = Instant::now();
    socket.send(&request).await?;
    let mut reply = [0; NTP_SIZE];
    let size = socket.recv(&mut reply).await?;
    let received = sent + start.elapsed().as_secs_f64();
    ensure!(size == NTP_SIZE, "the reply is not complete");
    parse_ntp(&reply, &id[..8], sent, received)
}

/// The offset from a reply (RFC 5905), and the local times of the request and the reply.
fn parse_ntp(reply: &[u8; NTP_SIZE], id: &[u8], sent: f64, received: f64) -> Result<f64> {
    let (leap, mode, stratum) = (reply[0] >> 6, reply[0] & 7, reply[1]);
    ensure!(
        mode == 4 && &reply[24..32] == id,
        "the reply is not valid"
    );
    ensure!(
        leap != 3 && (1..16).contains(&stratum),
        "the server does not know the time"
    );
    let read = |start: usize| {
        let part = |at: usize| {
            f64::from(u32::from_be_bytes([
                reply[at],
                reply[at + 1],
                reply[at + 2],
                reply[at + 3],
            ]))
        };
        let mut seconds = part(start);
        // The counter starts again in 2036.
        if seconds < NTP_EPOCH {
            seconds += 2f64.powi(32);
        }
        seconds + part(start + 4) / 2f64.powi(32) - NTP_EPOCH
    };
    Ok(((read(32) - sent) + (read(40) - received)) / 2.0)
}

async fn query_web(url: &str) -> Result<f64> {
    let client = files::client(WEB_TIMEOUT)?;
    let sent = now();
    let start = Instant::now();
    let response = client
        .head(url)
        .send()
        .await
        .with_context(|| format!("failed to get the time from {url}"))?;
    let middle = sent + start.elapsed().as_secs_f64() / 2.0;
    let date = response
        .headers()
        .get(DATE)
        .context("the reply does not have a date")?;
    // It does not have the fraction of the second.
    let offset = parse_date(date.to_str()?)? + 0.5 - middle;
    // This is not precise enough to correct a clock that is right.
    Ok(if offset.abs() < 1.5 { 0.0 } else { offset })
}

/// Reads a date such as `Sun, 27 Dec 2026 23:55:05 GMT`, as UNIX time.
fn parse_date(text: &str) -> Result<f64> {
    let parts: Vec<_> = text.split([' ', ':']).collect();
    let [_, day, month, year, hour, minute, second, "GMT"] = parts[..] else {
        bail!("the date {text:?} is not valid");
    };
    let months = [
        "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
    ];
    let month = (1u8..)
        .zip(months)
        .find(|(_, name)| *name == month)
        .context("the month is not valid")?
        .0;
    let date = Date::from_calendar_date(
        year.parse()?,
        Month::try_from(month)?,
        day.parse()?,
    )?;
    // A leap second does not exist in UNIX time.
    let second = second.parse::<u8>()?.min(59);
    let time = Time::from_hms(hour.parse()?, minute.parse()?, second)?;
    Ok(date.with_time(time).assume_utc().unix_timestamp() as f64)
}

#[cfg(test)]
mod tests {
    use tokio::io::{AsyncReadExt, AsyncWriteExt};
    use tokio::net::TcpListener;

    use super::*;

    const ID: [u8; 8] = [1, 2, 3, 4, 5, 6, 7, 8];

    /// A reply with the same time for when the request arrived and the reply was sent.
    fn reply(id: &[u8], unix_time: f64) -> [u8; NTP_SIZE] {
        let mut data = [0; NTP_SIZE];
        data[0] = 0x24;
        data[1] = 2;
        data[24..32].copy_from_slice(id);
        let time = unix_time + NTP_EPOCH;
        let seconds = (time as u64 % (1 << 32)) as u32;
        let fraction = (time.fract() * 2f64.powi(32)) as u32;
        for start in [32, 40] {
            data[start..start + 4].copy_from_slice(&seconds.to_be_bytes());
            data[start + 4..start + 8].copy_from_slice(&fraction.to_be_bytes());
        }
        data
    }

    #[test]
    fn calculates_the_offset() {
        // The clock is in TAI, and the reply takes 0.2 seconds.
        let utc = 1_798_131_600.0;
        let data = reply(&ID, utc + 0.1);
        let offset = parse_ntp(&data, &ID, utc + 37.0, utc + 37.2).unwrap();
        assert!((offset + 37.0).abs() < 1e-3, "{offset}");

        // After the counter starts again, in February of 2036.
        let utc = 2_100_000_000.0;
        let offset = parse_ntp(&reply(&ID, utc), &ID, utc, utc).unwrap();
        assert!(offset.abs() < 1e-3, "{offset}");
    }

    #[test]
    fn rejects_the_replies_without_a_valid_time() {
        let is_valid = |index: usize, value: u8| {
            let mut data = reply(&ID, 1_798_131_600.0);
            data[index] = value;
            parse_ntp(&data, &ID, 0.0, 0.0).is_ok()
        };
        assert!(is_valid(1, 1));
        // From a client, not synchronised, asking to not send more, and to other request.
        for (index, value) in [(0, 0x23), (0, 0xe4), (1, 0), (1, 16), (24, 9)] {
            assert!(!is_valid(index, value), "{index} {value}");
        }
    }

    #[tokio::test]
    async fn asks_an_ntp_server() {
        let server = UdpSocket::bind("127.0.0.1:0").await.unwrap();
        let address = server.local_addr().unwrap().to_string();
        tokio::spawn(async move {
            let mut request = [0; NTP_SIZE];
            let (_, client) = server.recv_from(&mut request).await.unwrap();
            let data = reply(&request[40..], now() - 37.0);
            server.send_to(&data, client).await.unwrap();
        });
        let offset = query_ntp(&address).await.unwrap();
        assert!((offset + 37.0).abs() < 0.5, "{offset}");
    }

    #[test]
    fn reads_the_dates() {
        let date = parse_date("Thu, 24 Dec 2026 17:00:00 GMT").unwrap();
        assert_eq!(date, 1_798_131_600.0);
        for text in [
            "",
            "Thu, 24 Dec 2026 17:00:00",
            "Thu, 24 Foo 2026 17:00:00 GMT",
            "Thu, 34 Dec 2026 17:00:00 GMT",
            "Thu, 24 Dec 2026 25:00:00 GMT",
        ] {
            assert!(parse_date(text).is_err(), "{text:?}");
        }
    }

    #[tokio::test]
    async fn asks_a_web_server() {
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let url = format!("http://{}", listener.local_addr().unwrap());
        tokio::spawn(async move {
            let (mut stream, _) = listener.accept().await.unwrap();
            let mut request = [0; 1024];
            let _ = stream.read(&mut request).await.unwrap();
            let text = "HTTP/1.1 200 OK\r\nDate: Thu, 24 Dec 2026 17:00:00 GMT\r\n\
                        Content-Length: 0\r\nConnection: close\r\n\r\n";
            stream.write_all(text.as_bytes()).await.unwrap();
        });
        let offset = query_web(&url).await.unwrap();
        let expected = 1_798_131_600.5 - now();
        assert!((offset - expected).abs() < 1.0, "{offset}");
    }

    #[tokio::test]
    async fn uses_the_last_measurement() {
        let clock = Clock(Mutex::new(Some(Measurement {
            offset: -37.0,
            at: Instant::now(),
        })));
        assert_eq!(clock.offset().await, Some(-37.0));
    }
}
