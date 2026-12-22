//! Product photos: public ones, uploads, and previews of photos that wait for review.

use axum::Json;
use axum::extract::{DefaultBodyLimit, State};
use axum::http::{HeaderName, StatusCode, header};
use indifit_contracts::{DetailsResponse, ErrorResponse, PhotoResponse};
use indifit_middleware::{Caller, HttpError, PathParams, RawBody};
use utoipa_axum::router::OpenApiRouter;
use utoipa_axum::routes;
use uuid::Uuid;

use crate::config::AppState;

const UPLOAD_LIMIT: usize = 8 * 1024 * 1024;

type Photo = ([(HeaderName, &'static str); 2], Vec<u8>);

pub fn router() -> OpenApiRouter<AppState> {
    OpenApiRouter::new().routes(routes!(show_photo))
}

/// Mounted behind the guard.
pub fn signed_router() -> OpenApiRouter<AppState> {
    OpenApiRouter::new()
        .routes(routes!(upload_photo))
        .layer(DefaultBodyLimit::max(UPLOAD_LIMIT))
        .routes(routes!(preview_photo))
}

#[utoipa::path(
    get,
    path = "/v1/photos/{photoId}",
    tag = "catalog",
    params(("photoId" = Uuid, Path)),
    responses(
        (status = OK, description = "The photo of a published product", content_type = "image/jpeg", body = Vec<u8>),
        (status = NOT_FOUND, description = "No such public photo", body = ErrorResponse)
    )
)]
pub async fn show_photo(
    State(state): State<AppState>,
    PathParams(photo_id): PathParams<Uuid>,
) -> Result<Photo, HttpError> {
    let content = state.photos.published(photo_id).await?;
    // A day and not longer: a moderator can hide the product.
    Ok(photo("public, max-age=86400", content))
}

#[utoipa::path(
    get,
    path = "/v1/photos/{photoId}/preview",
    tag = "contributions",
    params(("photoId" = Uuid, Path)),
    responses(
        (status = OK, description = "An uploaded photo, for its owner and moderators", content_type = "image/jpeg", body = Vec<u8>),
        (status = UNAUTHORIZED, description = "Not signed in", body = ErrorResponse),
        (status = NOT_FOUND, description = "No such photo of the caller", body = ErrorResponse)
    )
)]
pub async fn preview_photo(
    State(state): State<AppState>,
    Caller(actor): Caller,
    PathParams(photo_id): PathParams<Uuid>,
) -> Result<Photo, HttpError> {
    let content = state.photos.preview(actor, photo_id).await?;
    Ok(photo("private, no-store", content))
}

#[utoipa::path(
    post,
    path = "/v1/photos",
    tag = "contributions",
    request_body(content = Vec<u8>, content_type = "application/octet-stream", description = "A JPEG, PNG or WebP file of at most 8 MiB"),
    responses(
        (status = CREATED, description = "Stored without its metadata. Submit a product with the id within a day", body = DetailsResponse<PhotoResponse>),
        (status = BAD_REQUEST, description = "Not a picture", body = ErrorResponse),
        (status = UNAUTHORIZED, description = "Not signed in", body = ErrorResponse),
        (status = PAYLOAD_TOO_LARGE, description = "Larger than 8 MiB", body = ErrorResponse),
        (status = TOO_MANY_REQUESTS, description = "The daily limit is reached", body = ErrorResponse)
    )
)]
pub async fn upload_photo(
    State(state): State<AppState>,
    Caller(actor): Caller,
    RawBody(content): RawBody,
) -> Result<(StatusCode, Json<DetailsResponse<PhotoResponse>>), HttpError> {
    let id = state.photos.upload(actor, content.into()).await?;
    let data = PhotoResponse { id };
    Ok((StatusCode::CREATED, Json(DetailsResponse { data })))
}

fn photo(cache: &'static str, content: Vec<u8>) -> Photo {
    let headers = [
        (header::CONTENT_TYPE, "image/jpeg"),
        (header::CACHE_CONTROL, cache),
    ];
    (headers, content)
}
