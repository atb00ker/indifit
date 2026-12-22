use std::collections::BTreeMap;

use jiff::Timestamp;
use jiff::civil::Date;
use serde::{Deserialize, Serialize};
use utoipa::ToSchema;
use uuid::Uuid;

/// Amounts in 100 g or 100 ml.
#[derive(Clone, Debug, Deserialize, PartialEq, Serialize, ToSchema)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Nutrition {
    /// `g` or `ml`: what the amounts are in 100 of.
    pub basis: String,
    /// Amount per nutrient, in the unit `GET /api/v1/nutrients` gives. A nutrient that is not
    /// listed is unknown, not zero.
    pub amounts: BTreeMap<String, f64>,
}

/// What a product is. Contributors send the same shape.
#[derive(Clone, Debug, Deserialize, PartialEq, Serialize, ToSchema)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ProductDetails {
    /// `fresh` or `packaged`.
    pub kind: String,
    /// One of the codes `GET /api/v1/categories` gives.
    pub category: String,
    pub name: String,
    pub brand: Option<String>,
    /// The pack size as printed, for example `70 g`.
    pub quantity: Option<String>,
    pub barcode: Option<String>,
    pub description: Option<String>,
    /// Other names people search for.
    #[serde(default)]
    pub aliases: Vec<String>,
    /// As printed on the pack.
    pub ingredients: Option<String>,
    #[serde(default)]
    pub allergens: Vec<String>,
    /// `null` when unknown.
    pub nutrition: Option<Nutrition>,
    /// One serving, in the unit of the nutrition basis.
    pub serving: Option<f64>,
    /// An uploaded photo, at `GET /api/v1/photos/{photoId}`.
    pub photo_id: Option<Uuid>,
}

/// The record a product came from. Show it with the product: the licenses ask for credit.
#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize, ToSchema)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[serde(rename_all = "camelCase")]
pub struct RecordOrigin {
    /// One of the codes `GET /api/v1/sources` gives.
    pub source: String,
    pub reference: Option<String>,
    pub url: Option<String>,
    /// When the source last changed its record.
    pub updated_at: Option<Timestamp>,
}

/// Reports by what they conclude.
#[derive(Clone, Copy, Debug, Deserialize, Eq, PartialEq, Serialize, ToSchema)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[serde(rename_all = "camelCase")]
pub struct Tally {
    pub positive: u32,
    pub negative: u32,
    pub mixed: u32,
    pub neutral: u32,
}

#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize, ToSchema)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[serde(rename_all = "camelCase")]
pub struct Evidence {
    /// What independent tests say together: `untested`, `passed`, `failed`, `conflicting` or
    /// `inconclusive`. `untested` means that no test is known, never that the product is fine.
    pub standing: String,
    pub tests: Tally,
    pub news: Tally,
    /// Reports about an earlier version of the product, left out of the counts.
    pub outdated: u32,
}

/// A product in a list.
#[derive(Clone, Debug, Deserialize, PartialEq, Serialize, ToSchema)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[serde(rename_all = "camelCase")]
pub struct ProductSummary {
    pub id: Uuid,
    pub kind: String,
    pub category: String,
    pub name: String,
    pub brand: Option<String>,
    pub quantity: Option<String>,
    pub barcode: Option<String>,
    pub photo_id: Option<Uuid>,
    /// A photo at the source, for a product without an uploaded one.
    pub image_url: Option<String>,
    pub nutrition: Option<Nutrition>,
    pub source: String,
    pub evidence: Evidence,
}

/// `low`, `medium` or `high` by the UK front-of-pack thresholds.
#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize, ToSchema)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[serde(rename_all = "camelCase")]
pub struct NutrientLevel {
    pub nutrient: String,
    pub level: String,
}

/// The part of the daily reference amount on Indian labels.
#[derive(Clone, Debug, Deserialize, PartialEq, Serialize, ToSchema)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[serde(rename_all = "camelCase")]
pub struct DailyShare {
    pub nutrient: String,
    /// The amount for a day, in the unit of the nutrient.
    pub reference: f64,
    /// In 100 g or 100 ml.
    pub percent: f64,
    /// In one serving, when the serving size is known.
    pub serving_percent: Option<f64>,
}

/// What the nutrition means. Only nutrients with a known amount are listed.
#[derive(Clone, Debug, Deserialize, PartialEq, Serialize, ToSchema)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[serde(rename_all = "camelCase")]
pub struct Guidance {
    /// For packaged products only.
    pub levels: Vec<NutrientLevel>,
    pub daily_shares: Vec<DailyShare>,
}

/// A test or news item. The verdict is the source's, not Indifit's.
#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize, ToSchema)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[serde(rename_all = "camelCase")]
pub struct Report {
    pub id: Uuid,
    /// `test` or `news`.
    pub kind: String,
    /// `positive`, `negative`, `mixed` or `neutral`.
    pub verdict: String,
    pub title: String,
    pub summary: String,
    pub publisher: String,
    pub tested_by: Option<String>,
    /// The batch, pack size or variant that was tested.
    pub sample: Option<String>,
    /// The original report.
    pub url: String,
    pub published_on: Date,
    /// Why the report no longer describes the product on sale.
    pub outdated: Option<String>,
}

/// A product page in a shop.
#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize, ToSchema)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[serde(rename_all = "camelCase")]
pub struct Listing {
    pub id: Uuid,
    pub retailer: String,
    pub url: String,
}

/// Everything a product page shows.
#[derive(Clone, Debug, Deserialize, PartialEq, Serialize, ToSchema)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[serde(rename_all = "camelCase")]
pub struct ProductResponse {
    pub id: Uuid,
    /// Send it with a correction.
    pub revision: i32,
    pub details: ProductDetails,
    pub origin: RecordOrigin,
    pub image_url: Option<String>,
    pub guidance: Guidance,
    pub evidence: Evidence,
    /// Newest first, outdated ones included.
    pub reports: Vec<Report>,
    pub listings: Vec<Listing>,
    pub updated_at: Timestamp,
    /// When a contributor's correction was last published.
    pub corrected_at: Option<Timestamp>,
}

/// An earlier version of a product.
#[derive(Clone, Debug, Deserialize, PartialEq, Serialize, ToSchema)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[serde(rename_all = "camelCase")]
pub struct ProductRevision {
    pub revision: i32,
    pub details: ProductDetails,
    pub replaced_at: Timestamp,
    /// Why it was replaced.
    pub reason: String,
}

/// A report in the feed of all products.
#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize, ToSchema)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[serde(rename_all = "camelCase")]
pub struct ReportEntry {
    pub report: Report,
    pub product_id: Uuid,
    pub product_name: String,
    pub product_brand: Option<String>,
}

#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize, ToSchema)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[serde(rename_all = "camelCase")]
pub struct CategoryCount {
    pub category: String,
    pub products: u64,
}

#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize, ToSchema)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[serde(rename_all = "camelCase")]
pub struct Nutrient {
    pub nutrient: String,
    /// `kcal`, `g`, `mg` or `ug` (micrograms).
    pub unit: String,
    /// `true` for energy and macronutrients, `false` for minerals and vitamins.
    pub is_macro: bool,
}

/// Where data comes from, with the credit its license asks for.
#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize, ToSchema)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[serde(rename_all = "camelCase")]
pub struct DataSource {
    pub source: String,
    pub name: String,
    pub url: Option<String>,
    pub license: String,
    pub license_url: String,
    pub credit: String,
}

/// What a shop page shows. Nothing of it is stored or logged.
#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize, ToSchema)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct MatchRequest {
    pub url: String,
    pub title: Option<String>,
    pub barcode: Option<String>,
}

#[derive(Clone, Debug, Deserialize, PartialEq, Serialize, ToSchema)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[serde(rename_all = "camelCase")]
pub struct MatchResponse {
    /// `confirmed` by a barcode or a reviewed link, `possible` (show the products as a guess) or
    /// `none`.
    pub confidence: String,
    pub retailer: String,
    /// The address without tracking parts, to submit as a listing.
    pub url: String,
    pub products: Vec<ProductSummary>,
}
