/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-23
 *  @Filename: tron.rs
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

//! Tests of the client against a server that behaves as the Tron hub.

use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;

use boson_lib::connection::{
    Alternative, Client, ConnectionSettings, ConnectionState, ConnectionStatus, Event, Reply,
    ReplyCode, Server,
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
        // The lists of users and actors are requested when connecting, in any order.
        wait_reply(&client, "hub i users=").await;
        wait_reply(&client, "hub i Actors=").await;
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
            "keys getFor=hal stages version" => format!(
                "{NAME} {id} keys w unmatchedKeys=\"version\"\r\
                 {NAME} {id} keys_hal i stages=\"slew\",\"guide\"\r\
                 {NAME} {id} keys : \r"
            ),
            "hub commanders" => format!(
                "{NAME} {id} hub i user=\"{NAME}\",\"boson\",\"0.8\",\"macos\",\"::1\",\"a\"\r\
                 {NAME} {id} hub i user=\"APO.John\",\"TUI\",\"2\",\"Tk; X\",\"::1\",\"b\"\r\
                 {NAME} {id} hub i Commanders=\"{NAME}\",\"APO.John\",\"hal.hal\"\r\
                 {NAME} {id} hub i users=\"{NAME}\",\"APO.John\"\r\
                 {NAME} {id} hub : \r"
            ),
            "hub actors" => format!(
                "{NAME} {id} hub i Actors=\"hub\",\"tcc\"\r\
                 {NAME} {id} hub : \r"
            ),
            // The hub tells everybody when an actor connects.
            "tcc connect" => format!(
                ".hub 0 hub i Actors=\"hub\",\"tcc\",\"hal\"\r\
                 {NAME} {id} tcc : \r"
            ),
            // As in tron/Vocab/msg.py.
            _ if command.starts_with("msg ") => format!(
                "{NAME} {id} msg : msg=\"2026-12-24T01:02:03\", \"{}\"\r",
                command[4..].replace('\\', "\\\\").replace('"', "\\\"")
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

    let result = client.send_command("tcc status", false).await.unwrap();
    // The failed reply has the same ID, but is for the command of another client.
    assert!(result.succeeded, "{result:?}");
    wait_reply(&client, "CmdDone").await;

    let mut replies = client.replies();
    replies.retain(|reply| reply.sender != "hub" || !reply.internal);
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

    let result = client.send_command("mcp status", false).await.unwrap();
    assert!(!result.succeeded);
    assert!(result.rejected);
    assert_eq!(result.error.as_deref(), Some("not connected"));
    wait_reply(&client, "NoTarget").await;
}

#[tokio::test]
async fn watches_keywords() {
    let hub = Hub::new("127.0.0.1:0").await;
    let updates = Arc::new(Mutex::new(Vec::new()));
    let client = {
        let updates = updates.clone();
        Client::new(Handle::current(), 100, move |event| {
            if let Event::Keywords(keywords) = event {
                updates.lock().unwrap().extend(keywords);
            }
        })
    };
    let names = ["hal.stages", "hal.version", "tcc.axePos", "tcc status"].map(String::from);
    let wait_updates = async |n: usize| {
        timeout(TIMEOUT, async {
            while updates.lock().unwrap().len() < n {
                sleep(Duration::from_millis(5)).await;
            }
        })
        .await
        .expect("no updates");
    };

    // Without a connection there is nothing to ask.
    assert!(client.watch_keywords(&names).is_empty());
    client.connect(hub.settings("apo"), Some(PASSWORD.into()));
    wait_state(&client, ConnectionState::Connected).await;

    // The hub has the values sent before we connected.
    assert!(client.watch_keywords(&names).is_empty());
    wait_updates(1).await;
    client.send_command("tcc status", false).await.unwrap();
    wait_updates(2).await;
    let received = updates.lock().unwrap().clone();
    assert_eq!(received[0].name, "hal.stages");
    assert_eq!(
        received[0].values,
        [json!("slew"), json!("guide")]
    );
    assert_eq!(received[1].name, "tcc.axePos");
    assert_eq!(received[1].commander.as_deref(), Some(NAME));

    // The user did not send this command.
    for reply in client.replies() {
        // The last one is because the hub does not know the actor.
        let is_ours = reply.text.contains("getFor")
            || reply.sender == "hub"
            || reply.sender.starts_with("keys")
            || reply.text.contains("NoTarget");
        assert_eq!(
            reply.internal,
            is_ours || reply.sender == "cmds",
            "{}",
            reply.text
        );
    }
    assert!(
        !hub.received
            .lock()
            .unwrap()
            .iter()
            .any(|line| line.contains("tcc status "))
    );

    // It does not ask again for what it already knows.
    let known = client.watch_keywords(&["hal.stages".into()]);
    assert_eq!(known, received[..1]);
    let requests = || {
        let received = hub.received.lock().unwrap();
        received
            .iter()
            .filter(|line| line.contains("getFor=hal"))
            .count()
    };
    assert_eq!(requests(), 1);

    // The values are kept when connecting again to the same server.
    client.connect(hub.settings("apo"), Some(PASSWORD.into()));
    assert_eq!(
        client.watch_keywords(&["hal.stages".into()]),
        known
    );
    let other = Hub::new("127.0.0.1:0").await;
    client.connect(other.settings("apo"), Some(PASSWORD.into()));
    assert!(client.watch_keywords(&["hal.stages".into()]).is_empty());
}

#[tokio::test]
async fn does_not_request_keywords_of_other_observatories() {
    let hub = Hub::new("127.0.0.1:0").await;
    let client = hub.connect().await;
    client.set_actors(
        [("APO", ["hal", "tcc"]), ("LCO", ["hal", "yao"])]
            .map(|(name, actors)| {
                (
                    name.to_string(),
                    actors.map(String::from).to_vec(),
                )
            })
            .into(),
    );

    // The requests are sent in any order, so wait for all of them.
    let names = ["yao.version", "hal.stages", "tcc.axePos", "other.key"].map(String::from);
    client.watch_keywords(&names);
    let requests = || {
        let received = hub.received.lock().unwrap();
        let mut actors: Vec<_> = received
            .iter()
            .filter_map(|line| line.split_once("getFor=")?.1.split(' ').next())
            .map(String::from)
            .collect();
        actors.sort();
        actors
    };
    timeout(TIMEOUT, async {
        while requests().len() < 3 {
            sleep(Duration::from_millis(5)).await;
        }
    })
    .await
    .expect("no requests");
    sleep(Duration::from_millis(50)).await;
    assert_eq!(requests(), ["hal", "other", "tcc"]);
}

#[tokio::test]
async fn lists_actors() {
    let hub = Hub::new("127.0.0.1:0").await;
    let client = hub.connect().await;

    let actors = || client.keyword("hub.Actors").unwrap().values;
    assert_eq!(actors(), ["hub", "tcc"]);
    // The user did not ask for it.
    assert!(wait_reply(&client, "Actors=").await.internal);

    client.send_command("tcc connect", false).await.unwrap();
    assert_eq!(actors(), ["hub", "tcc", "hal"]);
}

#[tokio::test]
async fn lists_users() {
    let hub = Hub::new("127.0.0.1:0").await;
    let client = hub.connect().await;

    let names = client.watch_keywords(&["hub.users".into()]);
    assert_eq!(names[0].values, [json!(NAME), json!("APO.John")]);

    let users = client.keyword_history("hub.user");
    assert_eq!(users.len(), 2);
    assert_eq!(
        users[1].values[..4],
        ["APO.John", "TUI", "2", "Tk; X"]
    );
}

#[tokio::test]
async fn receives_messages_with_any_text() {
    let hub = Hub::new("127.0.0.1:0").await;
    let client = hub.connect().await;

    // The simulated hub splits the replies without looking at the characters.
    let messages = [
        format!("x{}", "🔭".repeat(40)),
        format!("ñ{}", "¿Está? — “sí”…".repeat(10)),
        "it's \"a, b\" (c; d=e) \\ \\\"".to_string(),
        "\"".to_string(),
        "5".to_string(),
        "T".to_string(),
        "a\u{2028}b\u{85}e\u{301}".to_string(),
        // How the new lines are sent.
        "a\u{b}\u{b}  b".to_string(),
    ];
    for message in &messages {
        let result = client
            .send_command(&format!("msg {message}"), false)
            .await
            .unwrap();
        assert!(result.succeeded, "{message:?}");
    }

    let received: Vec<_> = client
        .keyword_history("msg.msg")
        .iter()
        .map(|keyword| keyword.values[1].clone())
        .collect();
    assert_eq!(received, messages);
}

#[tokio::test]
async fn refuses_commands_that_the_hub_would_not_understand() {
    let hub = Hub::new("127.0.0.1:0").await;
    let client = hub.connect().await;
    let received = hub.received.lock().unwrap().len();

    let result = client
        .send_command("not-valid status", false)
        .await
        .unwrap();
    assert!(result.rejected);
    assert!(result.error.unwrap().contains("invalid actor name"));
    assert!(
        client
            .send_command("tcc a\r\n9 tcc b", false)
            .await
            .is_err()
    );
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
    let directory = tempfile::tempdir().unwrap();
    let client = client();
    client.record_in(directory.path().into());
    assert!(client.session_log().is_err());
    client.connect(hub.settings("apo"), Some(PASSWORD.into()));
    wait_state(&client, ConnectionState::Connected).await;
    let path = directory.path().join("saved.log");
    let read_log = || {
        client.session_log().unwrap().save(&path).unwrap();
        std::fs::read_to_string(&path).unwrap()
    };

    let command = tokio::spawn({
        let client = client.clone();
        async move { client.send_command("tcc hang", false).await }
    });
    wait_reply(&client, "tcc >").await;

    let address = hub.address.clone();
    drop(hub);
    wait_state(&client, ConnectionState::Reconnecting).await;
    let result = timeout(TIMEOUT, command).await.unwrap().unwrap().unwrap();
    assert!(result.error.unwrap().contains("lost the connection"));

    let hub = Hub::new(&address).await;
    wait_state(&client, ConnectionState::Connected).await;
    assert!(
        client
            .send_command("tcc status", false)
            .await
            .unwrap()
            .succeeded
    );
    let received = hub.received.lock().unwrap().join("\n");
    assert!(!received.contains("hang"));

    // The log includes what was received before reconnecting, although it was cleared, but
    // not before the user connects again.
    client.clear_replies();
    let log = read_log();
    assert!(log.contains("CmdSent tcc hang"));
    assert!(log.contains("CmdSent tcc status"));
    client.disconnect();
    assert_eq!(read_log(), log);
    client.connect(hub.settings("apo"), Some(PASSWORD.into()));
    wait_state(&client, ConnectionState::Connected).await;
    assert!(!read_log().contains("tcc"));
}

/// The tunnel to the other observatory, in the same port.
fn other_tunnel(hub: &Hub, password: &str, accept: bool) -> Alternative {
    let mut settings = hub.settings("apo");
    settings.observatory = "LCO".into();
    Alternative {
        settings,
        password: password.into(),
        message: "using LCO".into(),
        accept: Box::new(move || accept),
    }
}

#[tokio::test]
async fn uses_an_alternative_if_the_connection_fails() {
    let hub = Hub::new("127.0.0.1:0").await;
    let client = hub.connect().await;
    client.send_command("tcc status", false).await.unwrap();
    assert!(client.keyword("tcc.axePos").is_some());

    let alternatives = vec![
        other_tunnel(&hub, "wrong", true),
        other_tunnel(&hub, PASSWORD, true),
    ];
    client.connect_or(
        hub.settings("other"),
        Some(PASSWORD.into()),
        Box::new(move || alternatives),
    );
    let status = wait_state(&client, ConnectionState::Connected).await;
    assert_eq!(status.observatory, "LCO");
    assert_eq!(status.message.as_deref(), Some("using LCO"));
    // It is the same address, but not the same server.
    assert!(client.keyword("tcc.axePos").is_none());

    // It continues with the alternative.
    let address = hub.address.clone();
    drop(hub);
    wait_state(&client, ConnectionState::Reconnecting).await;
    let _hub = Hub::new(&address).await;
    let status = wait_state(&client, ConnectionState::Connected).await;
    assert_eq!(status.observatory, "LCO");
    assert_eq!(status.message, None);
}

#[tokio::test]
async fn reports_the_original_failure_if_no_alternative_works() {
    let hub = Hub::new("127.0.0.1:0").await;
    let client = client();

    for (password, accept) in [("wrong", true), (PASSWORD, false)] {
        let alternative = other_tunnel(&hub, password, accept);
        client.connect_or(
            hub.settings("other"),
            Some(PASSWORD.into()),
            Box::new(move || vec![alternative]),
        );
        let status = wait_state(&client, ConnectionState::AuthenticationFailed).await;
        assert_eq!(status.observatory, "APO");
        assert_eq!(status.message.as_deref(), Some("Unknown program"));
    }
}

#[tokio::test]
async fn never_uses_an_alternative_after_connecting() {
    let hub = Hub::new("127.0.0.1:0").await;
    let other = Hub::new("127.0.0.1:0").await;
    let client = client();
    let requests = Arc::new(AtomicUsize::new(0));

    let alternative = other_tunnel(&other, PASSWORD, true);
    let counter = requests.clone();
    client.connect_or(
        hub.settings("apo"),
        Some(PASSWORD.into()),
        Box::new(move || {
            counter.fetch_add(1, Ordering::Relaxed);
            vec![alternative]
        }),
    );
    wait_state(&client, ConnectionState::Connected).await;

    let address = hub.address.clone();
    drop(hub);
    wait_state(&client, ConnectionState::Reconnecting).await;
    // Long enough for a failed attempt to reconnect.
    sleep(Duration::from_millis(1500)).await;
    assert_eq!(
        client.status().state,
        ConnectionState::Reconnecting
    );

    let _hub = Hub::new(&address).await;
    let status = wait_state(&client, ConnectionState::Connected).await;
    assert_eq!(status.observatory, "APO");
    assert_eq!(requests.load(Ordering::Relaxed), 0);
}
