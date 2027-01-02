/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-23
 *  @Filename: broker.rs
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

//! Tests of the client against a real broker.
//!
//! They only run if `BOSON_TEST_AMQP` is set to the `host:port` of a RabbitMQ broker
//! that accepts the default `guest` user. Each test uses its own exchange.

use std::time::Duration;

use boson_lib::connection::{
    Client, CommandResult, ConnectionSettings, ConnectionState, ConnectionStatus, Reply, ReplyCode,
    Server,
};
use futures_util::StreamExt;
use lapin::options::{
    BasicConsumeOptions, BasicPublishOptions, ExchangeDeclareOptions, ExchangeDeleteOptions,
    QueueBindOptions, QueueDeclareOptions,
};
use lapin::types::{AMQPValue, FieldTable, ShortString};
use lapin::{BasicProperties, Channel, Connection, ConnectionProperties, ExchangeKind};
use tokio::net::{TcpListener, TcpStream};
use tokio::runtime::Handle;
use tokio::task::JoinSet;
use tokio::time::{sleep, timeout};
use uuid::Uuid;

const TIMEOUT: Duration = Duration::from_secs(15);

/// The broker and an exchange that only one test uses.
struct Broker {
    address: String,
    exchange: ShortString,
    channel: Channel,
    _connection: Connection,
}

impl Broker {
    async fn new() -> Option<Self> {
        let Ok(address) = std::env::var("BOSON_TEST_AMQP") else {
            eprintln!("Skipped: BOSON_TEST_AMQP is not set.");
            return None;
        };
        let connection = Connection::connect(
            &format!("amqp://guest:guest@{address}/%2f"),
            ConnectionProperties::default(),
        )
        .await
        .expect("the test broker is available");
        let channel = connection.create_channel().await.unwrap();
        let exchange = format!("boson_test_{}", Uuid::new_v4().simple());
        Some(Self {
            address,
            exchange: exchange.as_str().into(),
            channel,
            _connection: connection,
        })
    }

    async fn declare_exchange(&self, internal: bool) {
        // Not durable and removed with its last queue, as CLU does.
        let options = ExchangeDeclareOptions {
            auto_delete: true,
            internal,
            ..Default::default()
        };
        self.channel
            .exchange_declare(
                self.exchange.clone(),
                ExchangeKind::Topic,
                options,
                FieldTable::default(),
            )
            .await
            .unwrap();
    }

    /// Starts an actor that replies to `ping`, fails anything else, and never replies
    /// to `hang`.
    async fn start_actor(&self, name: &str) {
        let queue: ShortString = format!("{}_{name}", self.exchange).as_str().into();
        self.channel
            .queue_declare(
                queue.clone(),
                QueueDeclareOptions {
                    exclusive: true,
                    ..Default::default()
                },
                FieldTable::default(),
            )
            .await
            .unwrap();
        self.channel
            .queue_bind(
                queue.clone(),
                self.exchange.clone(),
                format!("command.{name}").as_str().into(),
                QueueBindOptions::default(),
                FieldTable::default(),
            )
            .await
            .unwrap();
        let mut commands = self
            .channel
            .basic_consume(
                queue,
                "".into(),
                BasicConsumeOptions {
                    no_ack: true,
                    ..Default::default()
                },
                FieldTable::default(),
            )
            .await
            .unwrap();

        let channel = self.channel.clone();
        let exchange = self.exchange.clone();
        let name = name.to_string();
        tokio::spawn(async move {
            while let Some(Ok(command)) = commands.next().await {
                let headers = command.properties.headers().clone().unwrap();
                let header = |key: &str| match headers.inner().get(key) {
                    Some(AMQPValue::LongString(value)) => value.to_string(),
                    other => panic!("unexpected header {key}: {other:?}"),
                };
                let ids = Some((header("commander_id"), header("command_id")));

                let body: serde_json::Value = serde_json::from_slice(&command.data).unwrap();
                let replies: &[_] = match body["command_string"].as_str().unwrap() {
                    "ping" => &[(">", "{}"), (":", r#"{"text": "Pong."}"#)],
                    "hang" => &[(">", "{}")],
                    _ => &[("f", r#"{"error": "Unknown command."}"#)],
                };
                for (code, body) in replies {
                    reply(
                        &channel,
                        &exchange,
                        &name,
                        ids.clone(),
                        code,
                        body,
                    )
                    .await;
                }
            }
        });
    }

    async fn broadcast(&self, actor: &str, body: &str) {
        reply(
            &self.channel,
            &self.exchange,
            actor,
            None,
            "i",
            body,
        )
        .await;
    }

    fn settings(&self) -> ConnectionSettings {
        self.settings_for(&self.address)
    }

    fn settings_for(&self, address: &str) -> ConnectionSettings {
        let (host, port) = address.rsplit_once(':').unwrap();
        ConnectionSettings {
            observatory: "APO".into(),
            user: "guest".into(),
            host: host.into(),
            port: port.parse().unwrap(),
            server: Server::RabbitMq {
                virtual_host: "/".into(),
                exchange: self.exchange.to_string(),
            },
        }
    }
}

/// Publishes a reply as a CLU actor does.
async fn reply(
    channel: &Channel,
    exchange: &ShortString,
    actor: &str,
    ids: Option<(String, String)>,
    code: &str,
    body: &str,
) {
    let mut headers = FieldTable::default();
    let mut add = |key: &str, value: &str| {
        headers.insert(key.into(), AMQPValue::LongString(value.into()));
    };
    add("message_code", code);
    add("sender", actor);
    let mut properties = BasicProperties::default();
    let routing_key = match &ids {
        Some((commander_id, command_id)) => {
            add("commander_id", commander_id);
            add("command_id", command_id);
            properties = properties.with_correlation_id(command_id.as_str().into());
            format!("reply.{commander_id}")
        }
        None => "reply.broadcast".to_string(),
    };
    channel
        .basic_publish(
            exchange.clone(),
            routing_key.as_str().into(),
            BasicPublishOptions::default(),
            body.as_bytes(),
            properties.with_headers(headers),
        )
        .await
        .unwrap();
}

/// A TCP proxy. The connections are cut when it is dropped.
async fn proxy(listen: &str, target: String) -> (String, JoinSet<()>) {
    let listener = TcpListener::bind(listen).await.unwrap();
    let address = listener.local_addr().unwrap().to_string();
    let mut tasks = JoinSet::new();
    tasks.spawn(async move {
        let mut connections = JoinSet::new();
        while let Ok((mut client, _)) = listener.accept().await {
            let mut server = TcpStream::connect(&target).await.unwrap();
            connections.spawn(async move {
                let _ = tokio::io::copy_bidirectional(&mut client, &mut server).await;
            });
        }
    });
    (address, tasks)
}

fn client() -> Client {
    Client::new(Handle::current(), 100, |_| {})
}

async fn connect(broker: &Broker) -> Client {
    let client = client();
    client.connect(broker.settings(), Some("guest".into()));
    wait_state(&client, ConnectionState::Connected).await;
    client
}

/// Sends a command and waits until it is done.
async fn send(client: &Client, command: &str) -> CommandResult {
    timeout(TIMEOUT, client.send_command(command, false))
        .await
        .unwrap_or_else(|_| panic!("{command:?} did not finish"))
        .unwrap()
}

async fn wait_state(client: &Client, state: ConnectionState) -> ConnectionStatus {
    let wait = async {
        while client.status().state != state {
            sleep(Duration::from_millis(10)).await;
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
            sleep(Duration::from_millis(10)).await;
        }
    })
    .await
    .unwrap_or_else(|_| panic!("no reply with {text:?}"))
}

#[tokio::test]
async fn receives_replies_and_commands_actors() {
    let Some(broker) = Broker::new().await else {
        return;
    };
    broker.declare_exchange(false).await;
    broker.start_actor("hal").await;
    let client = connect(&broker).await;

    broker.broadcast("jaeger", r#"{"folded": true}"#).await;
    let reply = wait_reply(&client, "folded").await;
    assert_eq!(reply.sender, "jaeger");
    assert_eq!(reply.code, ReplyCode::Info);
    assert!(!reply.mine);

    let result = send(&client, "hal ping").await;
    assert!(result.succeeded, "{result:?}");
    let reply = wait_reply(&client, "Pong.").await;
    assert!(reply.mine);
    assert_eq!(reply.command_id, Some(result.command_id));

    let result = send(&client, "hal nonsense").await;
    assert!(!result.succeeded);
    assert!(!result.rejected);
    wait_reply(&client, "Unknown command.").await;

    // The replies to other clients are received, but are not ours.
    let other = connect(&broker).await;
    let result = send(&other, "hal ping").await;
    timeout(TIMEOUT, async {
        while !client.replies().iter().any(|reply| {
            reply.command_id.as_ref() == Some(&result.command_id)
                && reply.code == ReplyCode::Done
                && !reply.mine
        }) {
            sleep(Duration::from_millis(10)).await;
        }
    })
    .await
    .expect("received the reply to the other client");
}

#[tokio::test]
async fn reports_actor_not_connected() {
    let Some(broker) = Broker::new().await else {
        return;
    };
    broker.declare_exchange(false).await;
    broker.start_actor("hal").await;
    let client = connect(&broker).await;

    let result = send(&client, "tcc status").await;
    assert_eq!(
        result.error.as_deref(),
        Some("tcc is not connected")
    );
    assert!(result.rejected);
    wait_reply(&client, "tcc is not connected").await;
}

#[tokio::test]
async fn reports_refused_commands_and_recovers() {
    let Some(broker) = Broker::new().await else {
        return;
    };
    // The broker refuses messages to internal exchanges with the same error that it uses
    // when the user does not have permission.
    broker.declare_exchange(true).await;
    let client = connect(&broker).await;

    // Twice, because the first one closes the channel.
    for _ in 0..2 {
        let result = send(&client, "hal ping").await;
        assert_eq!(
            result.error.as_deref(),
            Some("not allowed to command hal")
        );
    }
    assert_eq!(client.status().state, ConnectionState::Connected);

    // The connection is the same, so this needs a new channel for commands. There are no
    // replies since the queue was bound to the exchange that has been deleted.
    broker
        .channel
        .exchange_delete(
            broker.exchange.clone(),
            ExchangeDeleteOptions::default(),
        )
        .await
        .unwrap();
    broker.declare_exchange(false).await;
    let result = send(&client, "hal ping").await;
    assert_eq!(
        result.error.as_deref(),
        Some("hal is not connected")
    );
}

#[tokio::test]
async fn rejects_invalid_login() {
    let Some(broker) = Broker::new().await else {
        return;
    };
    let client = client();
    client.connect(broker.settings(), None);
    assert_eq!(
        client.status().state,
        ConnectionState::LoginRequired
    );
    assert!(client.send_command("hal ping", false).await.is_err());

    client.connect(broker.settings(), Some("wrong".into()));
    wait_state(&client, ConnectionState::AuthenticationFailed).await;
}

#[tokio::test]
async fn waits_for_the_exchange() {
    let Some(broker) = Broker::new().await else {
        return;
    };
    let client = client();
    client.connect(broker.settings(), Some("guest".into()));
    let status = wait_state(&client, ConnectionState::Reconnecting).await;
    assert!(
        status.message.unwrap().contains("does not exist"),
        "the message explains the problem"
    );

    broker.declare_exchange(false).await;
    wait_state(&client, ConnectionState::Connected).await;
}

#[tokio::test]
async fn reconnects() {
    let Some(broker) = Broker::new().await else {
        return;
    };
    broker.declare_exchange(false).await;
    broker.start_actor("hal").await;

    let (address, connections) = proxy("127.0.0.1:0", broker.address.clone()).await;
    let client = client();
    client.connect(
        broker.settings_for(&address),
        Some("guest".into()),
    );
    wait_state(&client, ConnectionState::Connected).await;

    let command = tokio::spawn({
        let client = client.clone();
        async move { client.send_command("hal hang", false).await }
    });
    wait_reply(&client, " >").await;

    drop(connections);
    wait_state(&client, ConnectionState::Reconnecting).await;
    let result = timeout(TIMEOUT, command).await.unwrap().unwrap().unwrap();
    assert!(!result.succeeded);
    assert!(!result.rejected);
    assert!(result.error.unwrap().contains("lost the connection"));

    let _proxy = proxy(&address, broker.address.clone()).await;
    wait_state(&client, ConnectionState::Connected).await;
    assert!(send(&client, "hal ping").await.succeeded);

    client.disconnect();
    assert_eq!(
        client.status().state,
        ConnectionState::Disconnected
    );
}
