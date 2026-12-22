//! HTTP server and one-shot commands.

use std::fs::File;
use std::io::BufWriter;
use std::path::Path;
use std::process::ExitCode;

use indifit_api::helpers::serve::{Limits, serve as serve_app};
use indifit_api::helpers::{bootstrap, data};
use indifit_api::{AppState, create_app};
use indifit_core::BoxError;
use indifit_database::operations::migrate;
use tokio::net::TcpListener;

#[tokio::main]
async fn main() -> Result<ExitCode, BoxError> {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let args: Vec<&str> = args.iter().map(String::as_str).collect();
    match args.as_slice() {
        [] => return Ok(run().await),
        ["migrate"] => return Ok(migrate::execute().await),
        ["import", "fresh-foods"] => data::import_fresh_foods().await?,
        ["import", "open-food-facts", path] => {
            data::import_open_food_facts(Path::new(path)).await?;
        }
        ["export", path] => {
            let mut file = BufWriter::new(File::create(path)?);
            data::export(&mut file).await?;
        }
        _ => {
            return Err("usage: server [migrate | import fresh-foods | \
                        import open-food-facts <file> | export <file>]"
                .into());
        }
    }
    Ok(ExitCode::SUCCESS)
}

async fn run() -> ExitCode {
    let state = match bootstrap::load().await {
        Ok(state) => state,
        Err(error) => {
            #[expect(
                clippy::print_stderr,
                reason = "the logger is not installed yet, so stderr is the only output"
            )]
            {
                eprintln!("api.server.start.failed {error}");
            }
            return ExitCode::FAILURE;
        }
    };

    match serve(state).await {
        Ok(()) => ExitCode::SUCCESS,
        Err(error) => {
            tracing::error!(error = %error, "api.server.failed");
            ExitCode::FAILURE
        }
    }
}

async fn serve(state: AppState) -> Result<(), BoxError> {
    bootstrap::clean_hourly(&state);
    let config = state.config.clone();
    let db = state.db.clone();
    let listener = TcpListener::bind((config.host.as_str(), config.port)).await?;
    tracing::info!(
        host = config.host,
        port = config.port,
        environment = %config.environment,
        "api.server.listening"
    );

    serve_app(listener, create_app(state), Limits::default(), shutdown()).await?;

    db.close().await;
    tracing::info!("api.server.stopped");
    Ok(())
}

/// Resolves on Ctrl+C or SIGTERM so in-flight requests can finish.
async fn shutdown() {
    let interrupt = async {
        let _ = tokio::signal::ctrl_c().await;
    };

    #[cfg(unix)]
    let terminate = async {
        match tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate()) {
            Ok(mut signal) => {
                signal.recv().await;
            }
            Err(error) => {
                tracing::warn!(error = %error, "api.server.signal.unavailable");
                std::future::pending::<()>().await;
            }
        }
    };
    #[cfg(not(unix))]
    let terminate = std::future::pending::<()>();

    tokio::select! {
        () = interrupt => tracing::info!(signal = "SIGINT", "api.server.shutdown"),
        () = terminate => tracing::info!(signal = "SIGTERM", "api.server.shutdown"),
    }
}
