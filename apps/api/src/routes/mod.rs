//! Route modules. Each exposes `router()` with its OpenAPI-documented handlers; mount it here.

pub mod catalog;
pub mod contributions;
#[cfg(feature = "docs")]
pub mod docs;
pub mod health;
pub mod photos;
pub mod review;
#[cfg(test)]
mod tests;

use axum::extract::DefaultBodyLimit;
use indifit_contracts::ErrorResponse;
use indifit_core::{DEFAULT_PAGE_SIZE, DomainResult, PaginationOptions};
use rsauth::RsAuth;
use utoipa::OpenApi;
use utoipa_axum::router::OpenApiRouter;

use crate::config::AppState;

#[derive(OpenApi)]
#[openapi(
    info(
        title = "Indifit API",
        version = "0.0.0",
        description = "Nutrition of food sold in India, with source-linked tests and news, and reviewed contributions."
    ),
    tags(
        (name = "health", description = "Liveness and readiness checks"),
        (name = "catalog", description = "Products, reports and reference data, open to everyone"),
        (name = "contributions", description = "Changes a signed-in person sends in"),
        (name = "review", description = "Moderation of contributions")
    ),
    components(schemas(ErrorResponse))
)]
pub struct ApiDoc;

/// Every documented route, collected into one router plus the OpenAPI document. `/api/auth` and
/// `/api/admin` are rsauth's. The services check the role of the caller.
pub fn router(auth: &RsAuth) -> OpenApiRouter<AppState> {
    let signed = contributions::router()
        .merge(review::router())
        .layer(auth.guard());
    let uploads = photos::signed_router()
        .layer(auth.guard())
        .layer(DefaultBodyLimit::max(photos::UPLOAD_LIMIT));
    let api = catalog::router()
        .merge(photos::router())
        .merge(signed)
        .merge(uploads)
        .merge(auth.router());
    // utoipa fills `info.license` from the workspace `license` in Cargo.toml.
    OpenApiRouter::with_openapi(ApiDoc::openapi())
        .merge(health::router())
        .nest("/api", api)
}

fn page(limit: Option<u32>, offset: Option<u32>) -> PaginationOptions {
    PaginationOptions {
        limit: limit.unwrap_or(DEFAULT_PAGE_SIZE),
        offset: offset.unwrap_or_default(),
    }
}

fn code<T: std::str::FromStr<Err = indifit_core::DomainError>>(
    text: Option<&str>,
) -> DomainResult<Option<T>> {
    text.filter(|text| !text.is_empty())
        .map(str::parse)
        .transpose()
}
