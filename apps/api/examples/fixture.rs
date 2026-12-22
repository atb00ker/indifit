//! Fixtures for `scripts/test-bruno.sh`: throwaway databases, and accounts, because Bruno cannot
//! run the OPAQUE client that signs in with a password. Refuses an environment that is not `local`.
//!
//! `fixture create <database>`, `fixture drop <database>`, or `fixture register <username>`, which
//! prints a session token.

use std::io::Write;

use indifit_core::BoxError;
use indifit_database::{DbConfig, Env, create_pool};
use rsauth::opaque::Registration;
use rsauth::{AuthConfig, ClientInfo, RsAuth};

const DATABASE_PREFIX: &str = "indifit_bruno_";
const PASSWORD: &str = "a password nobody signs in with";

#[tokio::main]
async fn main() -> Result<(), BoxError> {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let args: Vec<&str> = args.iter().map(String::as_str).collect();
    let env = Env::load();
    if env.get("ENVIRONMENT") != Some("local") {
        return Err("api.fixture.refused ENVIRONMENT is not local".into());
    }
    match args.as_slice() {
        ["create", name] => database(&env, "CREATE DATABASE", name).await,
        ["drop", name] => database(&env, "DROP DATABASE", name).await,
        ["register", username] => register(&env, username).await,
        _ => Err("usage: fixture create <database> | drop <database> | register <username>".into()),
    }
}

async fn database(env: &Env, command: &str, name: &str) -> Result<(), BoxError> {
    let run = name.strip_prefix(DATABASE_PREFIX).unwrap_or_default();
    if run.is_empty()
        || !run
            .bytes()
            .all(|byte| byte.is_ascii_digit() || byte == b'_')
    {
        return Err(format!("api.fixture.refused {name} is not a throwaway database").into());
    }
    let config = DbConfig {
        database: "postgres".to_owned(),
        ..DbConfig::parse(env)?
    };
    // The name is checked above: a statement like this takes no parameters.
    let statement = sqlx::AssertSqlSafe(format!("{command} {name}"));
    sqlx::query(statement)
        .execute(&create_pool(&config))
        .await?;
    Ok(())
}

async fn register(env: &Env, username: &str) -> Result<(), BoxError> {
    let auth = RsAuth::builder()
        .pool(create_pool(&DbConfig::parse(env)?))
        .config(AuthConfig::parse(env.vars())?)
        .build()
        .await?;
    let opaque = auth.opaque().ok_or("password sign-in is off")?;

    let (registration, request) = Registration::start(PASSWORD)?;
    let step = opaque.register_start(username, &request).await?;
    let finished = registration.finish(PASSWORD, &step.response)?;
    let signed_in = opaque
        .register_finish(
            step.token.expose(),
            username,
            env.get("AUTH_SETUP_TOKEN"),
            &finished.upload,
            &ClientInfo::new(None, "bruno"),
        )
        .await?;
    writeln!(std::io::stdout(), "{}", signed_in.token.expose())?;
    Ok(())
}
