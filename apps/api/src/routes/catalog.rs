//! The public catalog: products, reports, reference data and shop page matching.

use axum::Json;
use axum::extract::State;
use indifit_contracts::{
    CategoryCount, DataSource, DetailsResponse, ErrorResponse, ListResponse, MatchRequest,
    MatchResponse, Nutrient, ProductResponse, ProductRevision, ProductSummary, ReportEntry,
};
use indifit_core::{ProductFilter, ReportFilter, ShopPage, Source};
use indifit_middleware::{HttpError, JsonBody, PathParams, QueryParams};
use serde::Deserialize;
use utoipa::IntoParams;
use utoipa_axum::router::OpenApiRouter;
use utoipa_axum::routes;
use uuid::Uuid;

use crate::config::AppState;
use crate::helpers::mapping;
use crate::routes::{code, page};

pub fn router() -> OpenApiRouter<AppState> {
    OpenApiRouter::new()
        .routes(routes!(search_products))
        .routes(routes!(get_product))
        .routes(routes!(find_barcode))
        .routes(routes!(list_revisions))
        .routes(routes!(list_reports))
        .routes(routes!(list_categories))
        .routes(routes!(list_sources))
        .routes(routes!(list_nutrients))
        .routes(routes!(match_listing))
}

#[derive(Debug, Deserialize, IntoParams)]
#[into_params(parameter_in = Query)]
pub struct ProductQuery {
    /// Words of the name, brand or another name. Without it, products come in the order of names.
    query: Option<String>,
    /// `fresh` or `packaged`.
    kind: Option<String>,
    category: Option<String>,
    source: Option<String>,
    /// `any` for only products with a test, `failed` for those that failed one.
    tests: Option<String>,
    limit: Option<u32>,
    offset: Option<u32>,
}

#[utoipa::path(
    get,
    path = "/v1/products",
    tag = "catalog",
    params(ProductQuery),
    responses(
        (status = OK, description = "Products, best match first", body = ListResponse<ProductSummary>),
        (status = BAD_REQUEST, description = "Unknown filter or page", body = ErrorResponse)
    )
)]
pub async fn search_products(
    State(state): State<AppState>,
    QueryParams(query): QueryParams<ProductQuery>,
) -> Result<Json<ListResponse<ProductSummary>>, HttpError> {
    let filter = ProductFilter {
        words: Vec::new(),
        kind: code(query.kind.as_deref())?,
        category: code(query.category.as_deref())?,
        source: code(query.source.as_deref())?,
        tests: code(query.tests.as_deref())?,
    };
    let found = state
        .catalog
        .search(
            query.query.as_deref().unwrap_or_default(),
            filter,
            page(query.limit, query.offset),
        )
        .await?;
    Ok(Json(ListResponse {
        items: found.items.into_iter().map(mapping::summary).collect(),
        total: found.total,
    }))
}

#[utoipa::path(
    get,
    path = "/v1/products/{productId}",
    tag = "catalog",
    params(("productId" = Uuid, Path)),
    responses(
        (status = OK, description = "The product page", body = DetailsResponse<ProductResponse>),
        (status = NOT_FOUND, description = "No such product", body = ErrorResponse)
    )
)]
pub async fn get_product(
    State(state): State<AppState>,
    PathParams(product_id): PathParams<Uuid>,
) -> Result<Json<DetailsResponse<ProductResponse>>, HttpError> {
    let data = mapping::page(state.catalog.get(product_id).await?);
    Ok(Json(DetailsResponse { data }))
}

#[utoipa::path(
    get,
    path = "/v1/products/barcode/{barcode}",
    tag = "catalog",
    params(("barcode" = String, Path, description = "EAN-8, UPC-A, EAN-13 or GTIN-14")),
    responses(
        (status = OK, description = "The product page", body = DetailsResponse<ProductResponse>),
        (status = BAD_REQUEST, description = "Not a barcode", body = ErrorResponse),
        (status = NOT_FOUND, description = "No product with it", body = ErrorResponse)
    )
)]
pub async fn find_barcode(
    State(state): State<AppState>,
    PathParams(barcode): PathParams<String>,
) -> Result<Json<DetailsResponse<ProductResponse>>, HttpError> {
    let data = mapping::page(state.catalog.find(&barcode).await?);
    Ok(Json(DetailsResponse { data }))
}

#[utoipa::path(
    get,
    path = "/v1/products/{productId}/revisions",
    tag = "catalog",
    params(("productId" = Uuid, Path)),
    responses(
        (status = OK, description = "Earlier versions, newest first", body = ListResponse<ProductRevision>),
        (status = NOT_FOUND, description = "No such product", body = ErrorResponse)
    )
)]
pub async fn list_revisions(
    State(state): State<AppState>,
    PathParams(product_id): PathParams<Uuid>,
) -> Result<Json<ListResponse<ProductRevision>>, HttpError> {
    let revisions = state.catalog.revisions(product_id).await?;
    Ok(Json(everything(
        revisions.into_iter().map(mapping::revision).collect(),
    )))
}

#[derive(Debug, Deserialize, IntoParams)]
#[into_params(parameter_in = Query)]
pub struct ReportQuery {
    /// `test` or `news`.
    kind: Option<String>,
    /// `positive`, `negative`, `mixed` or `neutral`.
    verdict: Option<String>,
    limit: Option<u32>,
    offset: Option<u32>,
}

#[utoipa::path(
    get,
    path = "/v1/reports",
    tag = "catalog",
    params(ReportQuery),
    responses(
        (status = OK, description = "Reports of all products, newest first", body = ListResponse<ReportEntry>),
        (status = BAD_REQUEST, description = "Unknown filter or page", body = ErrorResponse)
    )
)]
pub async fn list_reports(
    State(state): State<AppState>,
    QueryParams(query): QueryParams<ReportQuery>,
) -> Result<Json<ListResponse<ReportEntry>>, HttpError> {
    let filter = ReportFilter {
        kind: code(query.kind.as_deref())?,
        verdict: code(query.verdict.as_deref())?,
    };
    let found = state
        .catalog
        .reports(filter, page(query.limit, query.offset))
        .await?;
    Ok(Json(ListResponse {
        items: found.items.into_iter().map(mapping::report_entry).collect(),
        total: found.total,
    }))
}

#[utoipa::path(
    get,
    path = "/v1/categories",
    tag = "catalog",
    responses((status = OK, description = "Every category with its number of products", body = ListResponse<CategoryCount>))
)]
pub async fn list_categories(
    State(state): State<AppState>,
) -> Result<Json<ListResponse<CategoryCount>>, HttpError> {
    let categories = state.catalog.categories().await?;
    Ok(Json(everything(
        categories
            .into_iter()
            .map(|(category, products)| CategoryCount {
                category: category.to_string(),
                products,
            })
            .collect(),
    )))
}

#[utoipa::path(
    get,
    path = "/v1/sources",
    tag = "catalog",
    responses((status = OK, description = "Data sources with their licenses", body = ListResponse<DataSource>))
)]
pub async fn list_sources() -> Json<ListResponse<DataSource>> {
    Json(everything(
        Source::ALL.iter().copied().map(mapping::source).collect(),
    ))
}

#[utoipa::path(
    get,
    path = "/v1/nutrients",
    tag = "catalog",
    responses((status = OK, description = "Nutrients in label order, with their units", body = ListResponse<Nutrient>))
)]
pub async fn list_nutrients() -> Json<ListResponse<Nutrient>> {
    Json(everything(
        indifit_core::Nutrient::ALL
            .iter()
            .map(|nutrient| Nutrient {
                nutrient: nutrient.to_string(),
                unit: nutrient.unit().to_string(),
                is_macro: nutrient.is_macro(),
            })
            .collect(),
    ))
}

/// A `POST`, so that the address of the page a person looks at stays out of access logs.
#[utoipa::path(
    post,
    path = "/v1/listings/match",
    tag = "catalog",
    request_body = MatchRequest,
    responses(
        (status = OK, description = "The product of a shop page, or guesses", body = DetailsResponse<MatchResponse>),
        (status = BAD_REQUEST, description = "Not a product page of a supported shop", body = ErrorResponse)
    )
)]
pub async fn match_listing(
    State(state): State<AppState>,
    JsonBody(body): JsonBody<MatchRequest>,
) -> Result<Json<DetailsResponse<MatchResponse>>, HttpError> {
    let page = ShopPage {
        url: body.url,
        title: body.title,
        barcode: body.barcode,
    };
    let data = mapping::matched(state.matches.find(&page).await?);
    Ok(Json(DetailsResponse { data }))
}

/// A list that is always sent whole.
fn everything<T>(items: Vec<T>) -> ListResponse<T> {
    let total = items.len() as u64;
    ListResponse { items, total }
}
