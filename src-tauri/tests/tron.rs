/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-23
 *  @Filename: tron.rs
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

//! Tests of the client against a server that behaves as the Tron hub.

use std::sync::{Arc, Mutex};
use std::time::Duration;

use boson_lib::connection::{
    Client, ConnectionSettings, ConnectionState, ConnectionStatus, Reply, ReplyCode, Server,
};
use serde_json::json;
use sha1::{Digest, Sha1};
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
use tokio::net::{TcpListener, TcpStream};
use tokio::runtime::Handle;
use tokio::task::JoinSet;
use tokio::time::{sleep, timeout};

const TIMEOUT: Duration = Duration::from_secs(15);
const NONCE: &str = "a+b/c==";
const PASSWORD: &str = "secret";
/// The hub changes the name of the user, as if there was already another one.
const NAME: &str = "APO.Jose_2";

/// A hub with only one actor, `tcc`. The connections are cut when it is dropped.
struct Hub {
    address: String,
    /// The lines received from the client.
    received: Arc<Mutex<Vec<String>>>,
    _tasks: JoinSet<()>,
}

impl Hub {
    async fn new(address: &str) -> Self {
        let listener = TcpListener::bind(address).await.unwrap();
        let address = listener.local_addr().unwrap().to_string();
        let received = Arc::new(Mutex::new(Vec::new()));

        let mut tasks = JoinSet::new();
        let lines = received.clone();
        tasks.spawn(async move {
            let mut connections = JoinSet::new();
            while let Ok((stream, _)) = listener.accept().await {
                connections.spawn(serve(stream, lines.clone()));
            }
        });

        Self {
            address,
            received,
            _tasks: tasks,
        }
    }

    fn settings(&self, program: &str) -> ConnectionSettings {
        let (host, port) = self.address.rsplit_once(':').unwrap();
        ConnectionSettings {
            observatory: "APO".into(),
            user: r#"Jose "x""#.into(),
            host: host.into(),
            port: port.parse().unwrap(),
            server: Server::Tron {
                program: program.into(),
            },
        }
    }

    async fn connect(&self) -> Client {
        let client = client();
        client.connect(self.settings("apo"), Some(PASSWORD.into()));
        wait_state(&client, ConnectionState::Connected).await;
        client
    }
}

async fn serve(stream: TcpStream, received: Arc<Mutex<Vec<String>>>) {
    let (reader, mut writer) = stream.into_split();
    let mut lines = BufReader::new(reader).split(b'\n');

    while let Ok(Some(line)) = lines.next_segment().await {
        // The hub only accepts this terminator.
        let line = String::from_utf8(line).unwrap();
        let line = line.strip_suffix('\r').expect("the line ends in CRLF");
        received.lock().unwrap().push(line.to_string());

        let (id, command) = line.split_once(' ').unwrap();
        let reply = match command {
            "auth knockKnock" => format!("TUI_1 {id} auth : nonce=\"{NONCE}\"\r"),
            _ if command.starts_with("auth login") => login(id, command),
            "tcc status" => format!(
                ".hub 0 cmds d CmdQueued=5,1.00,\"{NAME}\",{id},\"tcc\",1,\"status\"\r\
                 {NAME} {id} tcc > \r\
                 {NAME} {id} tcc i axePos=1.5,\"a;b\"\r\
                 APO.Other {id} tcc f \r\
                 .tcc 0 tcc w folded\r\
                 not valid\r\
                 {NAME} {id} tcc : \r\
                 .hub 0 cmds d CmdDone=5,\":\"\r"
            ),
            "tcc hang" => format!("{NAME} {id} tcc > \r"),
            _ => format!("{NAME} {id} hub f NoTarget=\"not connected\"\r"),
        };

        // Messages can arrive in pieces.
        for piece in reply.as_bytes().chunks(50) {
            writer.write_all(piece).await.unwrap();
            writer.flush().await.unwrap();
            sleep(Duration::from_millis(1)).await;
        }
    }
}

fn login(id: &str, command: &str) -> String {
    let hash = Sha1::digest(format!("{NONCE}{PASSWORD}"))
        .iter()
        .map(|byte| format!("{byte:02x}"))
        .collect::<String>();

    let result = if !command.contains(r#"program="APO""#) {
        r#"f why="unknown program""#.to_string()
    } else if !command.contains(&format!("password=\"{hash}\"")) {
        r#"f why="incorrect password""#.to_string()
    } else {
        assert!(command.contains(r#"username="Jose \"x\"""#));
        format!(r#": loggedIn; cmdrID="{NAME}""#)
    };
    format!("TUI_1 {id} auth {result}\r")
}

fn client() -> Client {
    Client::new(Handle::current(), 100, |_| {})
}

async fn wait_state(client: &Client, state: ConnectionState) -> ConnectionStatus {
    let wait = async {
        while client.status().state != state {
            sleep(Duration::from_millis(5)).await;
        }
        client.status()
    };
    match timeout(TIMEOUT, wait).await {
        Ok(status) => status,
        Err(_) => panic!("expected {state:?}, got {:?}", client.status()),
    }
}

async fn wait_reply(client: &Client, text: &str) -> Reply {
    timeout(TIMEOUT, async {
        loop {
            let replies = client.replies();
            if let Some(reply) = replies.into_iter().find(|r| r.text.contains(text)) {
                return reply;
            }
            sleep(Duration::from_millis(5)).await;
        }
    })
    .await
    .unwrap_or_else(|_| panic!("no reply with {text:?}"))
}

#[tokio::test]
async fn receives_replies_and_commands_actors() {
    let hub = Hub::new("127.0.0.1:0").await;
    let client = hub.connect().await;
    assert_eq!(client.status().user, NAME);

    let result = client.send_command("tcc status").await.unwrap();
    // The failed reply has the same ID, but is for the command of another client.
    assert!(result.succeeded, "{result:?}");
    wait_reply(&client, "CmdDone").await;

    let replies = client.replies();
    let texts: Vec<_> = replies.iter().map(|r| r.text.as_str()).collect();
    assert_eq!(
        texts,
        [
            "APO.Jose_2 CmdSent tcc status",
            "APO.Jose_2 CmdStarted tcc status",
            "APO.Jose_2 tcc >",
            r#"APO.Jose_2 tcc i axePos=1.5,"a;b""#,
            "APO.Other tcc f",
            ".tcc tcc w folded",
            "APO.Jose_2 tcc :",
            "APO.Jose_2 CmdDone tcc status",
        ]
    );
    let mine: Vec<_> = replies.iter().map(|r| r.mine).collect();
    assert_eq!(
        mine,
        [true, true, true, true, false, false, true, true]
    );

    let position = serde_json::to_value(&replies[3]).unwrap();
    assert_eq!(
        position["keywords"],
        json!({"axePos": [1.5, "a;b"]})
    );
    assert_eq!(position["commandId"], result.command_id);
    assert_eq!(replies[5].command_id, None);
    assert_eq!(replies[5].code, ReplyCode::Warning);

    let result = client.send_command("mcp status").await.unwrap();
    assert!(!result.succeeded);
    wait_reply(&client, "NoTarget").await;
}

#[tokio::test]
async fn refuses_commands_that_the_hub_would_not_understand() {
    let hub = Hub::new("127.0.0.1:0").await;
    let client = hub.connect().await;
    let received = hub.received.lock().unwrap().len();

    let result = client.send_command("not-valid status").await.unwrap();
    assert!(result.error.unwrap().contains("invalid actor name"));
    assert!(client.send_command("tcc a\r\n9 tcc b").await.is_err());
    assert_eq!(hub.received.lock().unwrap().len(), received);
}

#[tokio::test]
async fn rejects_invalid_login() {
    let hub = Hub::new("127.0.0.1:0").await;
    let client = client();

    client.connect(hub.settings("apo"), None);
    assert_eq!(
        client.status().state,
        ConnectionState::LoginRequired
    );

    client.connect(hub.settings("apo"), Some("wrong".into()));
    let status = wait_state(&client, ConnectionState::AuthenticationFailed).await;
    assert_eq!(
        status.message.as_deref(),
        Some("Invalid password")
    );

    client.connect(hub.settings("other"), Some(PASSWORD.into()));
    let status = wait_state(&client, ConnectionState::AuthenticationFailed).await;
    assert_eq!(status.message.as_deref(), Some("Unknown program"));

    let received = hub.received.lock().unwrap().join("\n");
    assert!(!received.contains("wrong") && !received.contains(PASSWORD));
}

#[tokio::test]
async fn reconnects_without_repeating_commands() {
    let hub = Hub::new("127.0.0.1:0").await;
    let client = hub.connect().await;

    let command = tokio::spawn({
        let client = client.clone();
        async move { client.send_command("tcc hang").await }
    });
    wait_reply(&client, "tcc >").await;

    let address = hub.address.clone();
    drop(hub);
    wait_state(&client, ConnectionState::Reconnecting).await;
    let result = timeout(TIMEOUT, command).await.unwrap().unwrap().unwrap();
    assert!(result.error.unwrap().contains("lost the connection"));

    let hub = Hub::new(&address).await;
    wait_state(&client, ConnectionState::Connected).await;
    assert!(client.send_command("tcc status").await.unwrap().succeeded);
    let received = hub.received.lock().unwrap().join("\n");
    assert!(!received.contains("hang"));
}
