use std::collections::BTreeMap;
use std::io::{self, Write};
use std::sync::{Arc, Mutex};

use axum::Router;
use axum::body::Body;
use axum::extract::Request;
use axum::http::StatusCode;
use axum::routing::post;
use http_body_util::BodyExt;
use indifit_middleware::{JsonBody, JsonFields};
use serde::Deserialize;
use serde_json::Value;
use tower::ServiceExt;

#[derive(Deserialize)]
struct Input {
    count: Option<u32>,
    amounts: Option<BTreeMap<String, u32>>,
}

impl JsonFields for Input {
    const FIELDS: &'static [&'static str] = &["count", "amounts"];
}

#[derive(Clone, Default)]
struct LogBuffer(Arc<Mutex<Vec<u8>>>);

impl Write for LogBuffer {
    fn write(&mut self, bytes: &[u8]) -> io::Result<usize> {
        self.0.lock().expect("log buffer").write(bytes)
    }

    fn flush(&mut self) -> io::Result<()> {
        Ok(())
    }
}

#[tokio::test]
async fn logs_json_error_kind_and_only_static_field_names() {
    let captured = LogBuffer::default();
    let writer = captured.clone();
    let subscriber = tracing_subscriber::fmt()
        .without_time()
        .with_ansi(false)
        .with_max_level(tracing::Level::TRACE)
        .with_writer(move || writer.clone())
        .finish();
    // This test binary has its own tracing dispatcher.
    tracing::subscriber::set_global_default(subscriber).expect("install log capture");
    let app =
        Router::new().route(
            "/",
            post(|JsonBody(input): JsonBody<Input>| async move {
                axum::Json((input.count, input.amounts))
            }),
        );

    for (json, field) in [
        (r#"{"count":"private-value"}"#, "count"),
        (r#"{"amounts":{"private-key":"private-value"}}"#, "amounts"),
    ] {
        let request = Request::post("/")
            .header("content-type", "application/json")
            .body(Body::from(json))
            .expect("request");
        let response = app.clone().oneshot(request).await.expect("response");
        assert_eq!(response.status(), StatusCode::BAD_REQUEST);
        let bytes = response
            .into_body()
            .collect()
            .await
            .expect("body")
            .to_bytes();
        let body: Value = serde_json::from_slice(&bytes).expect("JSON error");
        assert_eq!(body["code"], "VALIDATION_ERROR");
        assert_eq!(body["field"], field);
        assert!(!body.to_string().contains("private-"));
    }

    let bytes = captured.0.lock().expect("log buffer");
    let logs = std::str::from_utf8(&bytes).expect("UTF-8 logs");
    assert!(logs.contains("middleware.error.client"), "{logs}");
    assert!(
        logs.contains("does not match the expected JSON fields"),
        "{logs}"
    );
    assert!(logs.contains("field=\"count\""), "{logs}");
    assert!(logs.contains("field=\"amounts\""), "{logs}");
    assert!(!logs.contains("private-"), "{logs}");
}
