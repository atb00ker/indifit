//! Moderation. The services refuse a caller without the moderator or administrator role.

use axum::Json;
use axum::extract::State;
use axum::http::StatusCode;
use indifit_contracts::{
    ApproveRequest, Contributor, DetailsResponse, ErrorResponse, ListResponse, OutdateRequest,
    ReasonRequest, RejectRequest, Submission, TrustRequest,
};
use indifit_core::Status;
use indifit_middleware::{Caller, HttpError, JsonBody, PathParams, QueryParams};
use serde::Deserialize;
use utoipa::IntoParams;
use utoipa_axum::router::OpenApiRouter;
use utoipa_axum::routes;
use uuid::Uuid;

use crate::config::AppState;
use crate::helpers::mapping;
use crate::routes::contributions::{PageQuery, answer, list, names};
use crate::routes::{code, page};

/// Mounted behind the guard.
pub fn router() -> OpenApiRouter<AppState> {
    OpenApiRouter::new()
        .routes(routes!(review_submissions))
        .routes(routes!(approve_submission))
        .routes(routes!(reject_submission))
        .routes(routes!(hide_product))
        .routes(routes!(outdate_report))
        .routes(routes!(retract_report))
        .routes(routes!(unlink_listing))
        .routes(routes!(list_contributors))
        .routes(routes!(trust_contributor))
}

#[derive(Debug, Deserialize, IntoParams)]
#[into_params(parameter_in = Query)]
pub struct ReviewQuery {
    /// `pending` (the default, oldest first), `approved`, `rejected` or `withdrawn`.
    status: Option<String>,
    limit: Option<u32>,
    offset: Option<u32>,
}

#[utoipa::path(
    get,
    path = "/v1/review/submissions",
    tag = "review",
    params(ReviewQuery),
    responses(
        (status = OK, description = "Submissions of everyone", body = ListResponse<Submission>),
        (status = UNAUTHORIZED, description = "Not signed in", body = ErrorResponse),
        (status = FORBIDDEN, description = "Not a moderator", body = ErrorResponse)
    )
)]
pub async fn review_submissions(
    State(state): State<AppState>,
    Caller(actor): Caller,
    QueryParams(query): QueryParams<ReviewQuery>,
) -> Result<Json<ListResponse<Submission>>, HttpError> {
    let status = code(query.status.as_deref())?.unwrap_or(Status::Pending);
    let found = state
        .contributions
        .queue(actor, status, page(query.limit, query.offset))
        .await?;
    list(&state, found).await
}

#[utoipa::path(
    post,
    path = "/v1/review/submissions/{submissionId}/approve",
    tag = "review",
    params(("submissionId" = Uuid, Path)),
    request_body = ApproveRequest,
    responses(
        (status = OK, description = "Published", body = DetailsResponse<Submission>),
        (status = UNAUTHORIZED, description = "Not signed in", body = ErrorResponse),
        (status = FORBIDDEN, description = "Not a moderator", body = ErrorResponse),
        (status = NOT_FOUND, description = "No such submission", body = ErrorResponse),
        (status = UNPROCESSABLE_ENTITY, description = "Already decided, or the product changed since", body = ErrorResponse)
    )
)]
pub async fn approve_submission(
    State(state): State<AppState>,
    Caller(actor): Caller,
    PathParams(submission_id): PathParams<Uuid>,
    JsonBody(body): JsonBody<ApproveRequest>,
) -> Result<Json<DetailsResponse<Submission>>, HttpError> {
    let submission = state
        .contributions
        .approve(actor, submission_id, body.note.as_deref())
        .await?;
    answer(&state, submission).await
}

#[utoipa::path(
    post,
    path = "/v1/review/submissions/{submissionId}/reject",
    tag = "review",
    params(("submissionId" = Uuid, Path)),
    request_body = RejectRequest,
    responses(
        (status = OK, description = "Rejected", body = DetailsResponse<Submission>),
        (status = UNAUTHORIZED, description = "Not signed in", body = ErrorResponse),
        (status = FORBIDDEN, description = "Not a moderator", body = ErrorResponse),
        (status = NOT_FOUND, description = "No such submission", body = ErrorResponse),
        (status = UNPROCESSABLE_ENTITY, description = "Already decided", body = ErrorResponse)
    )
)]
pub async fn reject_submission(
    State(state): State<AppState>,
    Caller(actor): Caller,
    PathParams(submission_id): PathParams<Uuid>,
    JsonBody(body): JsonBody<RejectRequest>,
) -> Result<Json<DetailsResponse<Submission>>, HttpError> {
    let submission = state
        .contributions
        .reject(actor, submission_id, &body.note)
        .await?;
    answer(&state, submission).await
}

#[utoipa::path(
    post,
    path = "/v1/review/products/{productId}/hide",
    tag = "review",
    params(("productId" = Uuid, Path)),
    request_body = ReasonRequest,
    responses(
        (status = NO_CONTENT, description = "No longer public. An import does not bring it back"),
        (status = UNAUTHORIZED, description = "Not signed in", body = ErrorResponse),
        (status = FORBIDDEN, description = "Not a moderator", body = ErrorResponse),
        (status = NOT_FOUND, description = "No such product", body = ErrorResponse)
    )
)]
pub async fn hide_product(
    State(state): State<AppState>,
    Caller(actor): Caller,
    PathParams(product_id): PathParams<Uuid>,
    JsonBody(body): JsonBody<ReasonRequest>,
) -> Result<StatusCode, HttpError> {
    state
        .contributions
        .hide_product(actor, product_id, &body.reason)
        .await?;
    Ok(StatusCode::NO_CONTENT)
}

#[utoipa::path(
    post,
    path = "/v1/review/reports/{reportId}/outdate",
    tag = "review",
    params(("reportId" = Uuid, Path)),
    request_body = OutdateRequest,
    responses(
        (status = NO_CONTENT, description = "Still shown, but no longer counted, or current again"),
        (status = UNAUTHORIZED, description = "Not signed in", body = ErrorResponse),
        (status = FORBIDDEN, description = "Not a moderator", body = ErrorResponse),
        (status = NOT_FOUND, description = "No such report", body = ErrorResponse)
    )
)]
pub async fn outdate_report(
    State(state): State<AppState>,
    Caller(actor): Caller,
    PathParams(report_id): PathParams<Uuid>,
    JsonBody(body): JsonBody<OutdateRequest>,
) -> Result<StatusCode, HttpError> {
    state
        .contributions
        .outdate_report(actor, report_id, body.reason.as_deref())
        .await?;
    Ok(StatusCode::NO_CONTENT)
}

#[utoipa::path(
    post,
    path = "/v1/review/reports/{reportId}/retract",
    tag = "review",
    params(("reportId" = Uuid, Path)),
    request_body = ReasonRequest,
    responses(
        (status = NO_CONTENT, description = "No longer public"),
        (status = UNAUTHORIZED, description = "Not signed in", body = ErrorResponse),
        (status = FORBIDDEN, description = "Not a moderator", body = ErrorResponse),
        (status = NOT_FOUND, description = "No such report", body = ErrorResponse)
    )
)]
pub async fn retract_report(
    State(state): State<AppState>,
    Caller(actor): Caller,
    PathParams(report_id): PathParams<Uuid>,
    JsonBody(body): JsonBody<ReasonRequest>,
) -> Result<StatusCode, HttpError> {
    state
        .contributions
        .retract_report(actor, report_id, &body.reason)
        .await?;
    Ok(StatusCode::NO_CONTENT)
}

#[utoipa::path(
    delete,
    path = "/v1/review/listings/{listingId}",
    tag = "review",
    params(("listingId" = Uuid, Path)),
    responses(
        (status = NO_CONTENT, description = "The shop page no longer leads to the product"),
        (status = UNAUTHORIZED, description = "Not signed in", body = ErrorResponse),
        (status = FORBIDDEN, description = "Not a moderator", body = ErrorResponse),
        (status = NOT_FOUND, description = "No such listing", body = ErrorResponse)
    )
)]
pub async fn unlink_listing(
    State(state): State<AppState>,
    Caller(actor): Caller,
    PathParams(listing_id): PathParams<Uuid>,
) -> Result<StatusCode, HttpError> {
    state
        .contributions
        .unlink_listing(actor, listing_id)
        .await?;
    Ok(StatusCode::NO_CONTENT)
}

#[utoipa::path(
    get,
    path = "/v1/contributors",
    tag = "review",
    params(PageQuery),
    responses(
        (status = OK, description = "People who contributed or are trusted", body = ListResponse<Contributor>),
        (status = UNAUTHORIZED, description = "Not signed in", body = ErrorResponse),
        (status = FORBIDDEN, description = "Not an administrator", body = ErrorResponse)
    )
)]
pub async fn list_contributors(
    State(state): State<AppState>,
    Caller(actor): Caller,
    QueryParams(query): QueryParams<PageQuery>,
) -> Result<Json<ListResponse<Contributor>>, HttpError> {
    let found = state
        .contributions
        .contributors(actor, page(query.limit, query.offset))
        .await?;
    let names = names(&state, found.items.iter().map(|item| item.user_id)).await?;
    Ok(Json(ListResponse {
        items: found
            .items
            .into_iter()
            .map(|item| Contributor {
                person: mapping::person(item.user_id, &names),
                trusted: item.trusted,
                approved: item.approved,
                rejected: item.rejected,
                pending: item.pending,
            })
            .collect(),
        total: found.total,
    }))
}

#[utoipa::path(
    put,
    path = "/v1/contributors/{userId}/trust",
    tag = "review",
    params(("userId" = Uuid, Path)),
    request_body = TrustRequest,
    responses(
        (status = NO_CONTENT, description = "A trusted person's changes are published without review"),
        (status = UNAUTHORIZED, description = "Not signed in", body = ErrorResponse),
        (status = FORBIDDEN, description = "Not an administrator", body = ErrorResponse),
        (status = NOT_FOUND, description = "No such account", body = ErrorResponse)
    )
)]
pub async fn trust_contributor(
    State(state): State<AppState>,
    Caller(actor): Caller,
    PathParams(user_id): PathParams<Uuid>,
    JsonBody(body): JsonBody<TrustRequest>,
) -> Result<StatusCode, HttpError> {
    state
        .contributions
        .trust(actor, user_id, body.trusted)
        .await?;
    Ok(StatusCode::NO_CONTENT)
}
