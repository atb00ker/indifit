//! A signed-in person's own submissions.

use std::collections::HashMap;

use axum::Json;
use axum::extract::State;
use axum::http::StatusCode;
use indifit_contracts::{Change, DetailsResponse, ErrorResponse, ListResponse, Submission};
use indifit_core::PaginatedResult;
use indifit_middleware::{Caller, HttpError, JsonBody, PathParams, QueryParams};
use rsauth::UserId;
use serde::Deserialize;
use utoipa::IntoParams;
use utoipa_axum::router::OpenApiRouter;
use utoipa_axum::routes;
use uuid::Uuid;

use crate::config::AppState;
use crate::helpers::mapping;
use crate::routes::page;

/// Mounted behind the guard.
pub fn router() -> OpenApiRouter<AppState> {
    OpenApiRouter::new()
        .routes(routes!(list_submissions, submit_change))
        .routes(routes!(get_submission, withdraw_submission))
}

#[derive(Debug, Deserialize, IntoParams)]
#[into_params(parameter_in = Query)]
pub struct PageQuery {
    pub limit: Option<u32>,
    pub offset: Option<u32>,
}

#[utoipa::path(
    post,
    path = "/v1/submissions",
    tag = "contributions",
    request_body = Change,
    responses(
        (status = CREATED, description = "Waits for review, or published at once for a trusted contributor", body = DetailsResponse<Submission>),
        (status = BAD_REQUEST, description = "Invalid facts", body = ErrorResponse),
        (status = UNAUTHORIZED, description = "Not signed in", body = ErrorResponse),
        (status = NOT_FOUND, description = "No such product", body = ErrorResponse),
        (status = UNPROCESSABLE_ENTITY, description = "The product changed, or the barcode or listing exists", body = ErrorResponse),
        (status = TOO_MANY_REQUESTS, description = "The daily limit is reached", body = ErrorResponse)
    )
)]
pub async fn submit_change(
    State(state): State<AppState>,
    Caller(actor): Caller,
    JsonBody(body): JsonBody<Change>,
) -> Result<(StatusCode, Json<DetailsResponse<Submission>>), HttpError> {
    let change = mapping::read_change(body)?;
    let submission = state.contributions.submit(actor, change).await?;
    Ok((StatusCode::CREATED, answer(&state, submission).await?))
}

#[utoipa::path(
    get,
    path = "/v1/submissions",
    tag = "contributions",
    params(PageQuery),
    responses(
        (status = OK, description = "The caller's submissions, newest first", body = ListResponse<Submission>),
        (status = UNAUTHORIZED, description = "Not signed in", body = ErrorResponse)
    )
)]
pub async fn list_submissions(
    State(state): State<AppState>,
    Caller(actor): Caller,
    QueryParams(query): QueryParams<PageQuery>,
) -> Result<Json<ListResponse<Submission>>, HttpError> {
    let found = state
        .contributions
        .mine(actor, page(query.limit, query.offset))
        .await?;
    list(&state, found).await
}

#[utoipa::path(
    get,
    path = "/v1/submissions/{submissionId}",
    tag = "contributions",
    params(("submissionId" = Uuid, Path)),
    responses(
        (status = OK, description = "A submission, for its author and moderators", body = DetailsResponse<Submission>),
        (status = UNAUTHORIZED, description = "Not signed in", body = ErrorResponse),
        (status = NOT_FOUND, description = "No such submission of the caller", body = ErrorResponse)
    )
)]
pub async fn get_submission(
    State(state): State<AppState>,
    Caller(actor): Caller,
    PathParams(submission_id): PathParams<Uuid>,
) -> Result<Json<DetailsResponse<Submission>>, HttpError> {
    let submission = state.contributions.get(actor, submission_id).await?;
    answer(&state, submission).await
}

#[utoipa::path(
    delete,
    path = "/v1/submissions/{submissionId}",
    tag = "contributions",
    params(("submissionId" = Uuid, Path)),
    responses(
        (status = NO_CONTENT, description = "Withdrawn"),
        (status = UNAUTHORIZED, description = "Not signed in", body = ErrorResponse),
        (status = NOT_FOUND, description = "No such submission of the caller", body = ErrorResponse),
        (status = UNPROCESSABLE_ENTITY, description = "Already decided", body = ErrorResponse)
    )
)]
pub async fn withdraw_submission(
    State(state): State<AppState>,
    Caller(actor): Caller,
    PathParams(submission_id): PathParams<Uuid>,
) -> Result<StatusCode, HttpError> {
    state.contributions.withdraw(actor, submission_id).await?;
    Ok(StatusCode::NO_CONTENT)
}

pub async fn answer(
    state: &AppState,
    submission: indifit_core::Submission,
) -> Result<Json<DetailsResponse<Submission>>, HttpError> {
    let names = names(state, submission.author_id).await?;
    let product = submission.change.product_id();
    let products = state.catalog.names(product.as_slice()).await?;
    let data = mapping::submission(submission, &names, &products);
    Ok(Json(DetailsResponse { data }))
}

pub async fn list(
    state: &AppState,
    found: PaginatedResult<indifit_core::Submission>,
) -> Result<Json<ListResponse<Submission>>, HttpError> {
    let authors = found.items.iter().filter_map(|item| item.author_id);
    let names = names(state, authors).await?;
    let mut products: Vec<Uuid> = found
        .items
        .iter()
        .filter_map(|item| item.change.product_id())
        .collect();
    products.sort_unstable();
    products.dedup();
    let products = state.catalog.names(&products).await?;
    Ok(Json(ListResponse {
        items: found
            .items
            .into_iter()
            .map(|item| mapping::submission(item, &names, &products))
            .collect(),
        total: found.total,
    }))
}

/// The display names of accounts.
pub async fn names(
    state: &AppState,
    ids: impl IntoIterator<Item = Uuid>,
) -> Result<HashMap<Uuid, String>, HttpError> {
    let mut ids: Vec<Uuid> = ids.into_iter().collect();
    ids.sort_unstable();
    ids.dedup();
    let ids: Vec<UserId> = ids.into_iter().map(UserId::from).collect();
    let users = state.auth.service().users(&ids).await?;
    Ok(users
        .into_iter()
        .map(|user| (user.id.as_uuid(), user.display_name.to_string()))
        .collect())
}
