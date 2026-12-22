//! HTTP adapter: builds the axum app from its state.
//!
//! The state comes from [`helpers::bootstrap::load`]. Route handlers never wire services
//! themselves.

pub mod config;
pub mod helpers;
pub mod routes;

use axum::Router;
use axum::middleware::from_fn;
use indifit_middleware::{
    CorsOptions, catch_panics, cors, deadline, method_not_allowed, not_found, request_id,
    request_logger, security_headers,
};

pub use crate::config::{AppConfig, AppState};

pub fn create_app(state: AppState) -> Router {
    let cors_options = CorsOptions {
        allow_localhost: state.config.environment.is_local(),
        allowed_origins: state.config.cors_allowed_origins.clone(),
    };
    let (router, openapi) = routes::router(&state.auth).split_for_parts();

    #[cfg(feature = "docs")]
    let router = if state.config.environment.is_local() {
        router.merge(routes::docs::router(openapi))
    } else {
        router
    };
    #[cfg(not(feature = "docs"))]
    drop(openapi);

    // `layer` wraps everything added before it, so the last layer is the outermost.
    router
        .method_not_allowed_fallback(method_not_allowed)
        .fallback(not_found)
        .layer(from_fn(deadline))
        .layer(catch_panics())
        .layer(from_fn(request_logger))
        .layer(from_fn(request_id))
        .layer(from_fn(security_headers))
        .layer(cors(cors_options))
        .with_state(state)
}
