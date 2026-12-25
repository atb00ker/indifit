//! Helpers for colocated route tests.

use std::time::Duration;

use axum::Router;
use axum::body::Body;
use axum::http::{HeaderMap, Request, StatusCode};
use http_body_util::BodyExt;
use indifit_core::{Environment, LogLevel};
use indifit_database::{DbConfig, DbSsl};
use rsauth::testing::Fakes;
use rsauth::{AuthConfig, EncryptionConfig, RsAuth, Signups};
use serde_json::Value;
use tower::ServiceExt;

use crate::config::AppConfig;
use crate::create_app;
use crate::helpers::bootstrap::wire;

pub const SETUP_TOKEN: &str = "a-long-enough-setup-token";

/// Local config whose database is unreachable (port 1), so readiness reports `down`.
pub fn config() -> AppConfig {
    AppConfig {
        environment: Environment::Local,
        host: "127.0.0.1".to_owned(),
        port: 3000,
        log_level: LogLevel::Error,
        auto_migrate: false,
        db: DbConfig {
            host: "127.0.0.1".to_owned(),
            port: 1,
            database: "test".to_owned(),
            username: "postgres".to_owned(),
            password: "postgres".to_owned(),
            ssl: DbSsl::Disabled,
            pool_max: 1,
            connection_timeout: Duration::from_millis(500),
        },
    }
}

pub fn auth_config(opaque_setup: &str) -> AuthConfig {
    AuthConfig::builder()
        .public_url("https://indifit.example")
        .setup_token(SETUP_TOKEN)
        .opaque_setup(opaque_setup)
        .encryption(
            EncryptionConfig::new("AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8")
                .expect("valid key"),
        )
        .registration(Signups::Open)
        .build()
        .expect("valid auth config")
}

/// The app with accounts in memory and no database, for routes that need neither.
pub async fn app_with(config: AppConfig) -> Router {
    let auth = RsAuth::builder()
        .ports(Fakes::new().ports())
        .config(auth_config(Fakes::SETUP))
        .build()
        .await
        .expect("built");
    let db = indifit_database::create_pool(&config.db);
    create_app(wire(config, db, auth))
}

pub async fn app() -> Router {
    app_with(config()).await
}

pub struct TestResponse {
    pub status: StatusCode,
    pub headers: HeaderMap,
    pub body: Value,
}

pub async fn send(app: Router, request: Request<Body>) -> TestResponse {
    let response = app.oneshot(request).await.expect("infallible router");
    let status = response.status();
    let headers = response.headers().clone();
    let bytes = response
        .into_body()
        .collect()
        .await
        .expect("body")
        .to_bytes();
    TestResponse {
        status,
        headers,
        body: serde_json::from_slice(&bytes).unwrap_or(Value::Null),
    }
}

pub async fn get(app: Router, uri: &str) -> TestResponse {
    let request = Request::builder()
        .uri(uri)
        .body(Body::empty())
        .expect("request");
    send(app, request).await
}
