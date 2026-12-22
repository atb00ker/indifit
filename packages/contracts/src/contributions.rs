use jiff::Timestamp;
use jiff::civil::Date;
use serde::{Deserialize, Serialize};
use utoipa::ToSchema;
use uuid::Uuid;

use crate::catalog::ProductDetails;

/// A test or news item to add to a product.
#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize, ToSchema)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ReportDraft {
    pub product_id: Uuid,
    /// `test` or `news`.
    pub kind: String,
    /// What the source concludes: `positive`, `negative`, `mixed` or `neutral`.
    pub verdict: String,
    pub title: String,
    pub summary: String,
    pub publisher: String,
    /// Required for a test.
    pub tested_by: Option<String>,
    pub sample: Option<String>,
    /// The original report, with `https`.
    pub url: String,
    pub published_on: Date,
}

/// What a submission would change.
#[derive(Clone, Debug, Deserialize, PartialEq, Serialize, ToSchema)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[serde(
    tag = "type",
    rename_all = "kebab-case",
    rename_all_fields = "camelCase",
    deny_unknown_fields
)]
pub enum Change {
    /// A product the catalog does not have.
    Product {
        details: ProductDetails,
    },
    /// New details for a product.
    Correction {
        product_id: Uuid,
        /// The revision the details are based on.
        revision: i32,
        details: ProductDetails,
        /// Where the new facts come from.
        reason: String,
    },
    Report {
        report: ReportDraft,
    },
    /// The page of a product in a shop.
    Listing {
        product_id: Uuid,
        url: String,
    },
    /// Something is wrong and a moderator has to look.
    Problem {
        product_id: Uuid,
        message: String,
    },
}

#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize, ToSchema)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[serde(rename_all = "camelCase")]
pub struct Person {
    pub id: Uuid,
    pub name: String,
}

#[derive(Clone, Debug, Deserialize, PartialEq, Serialize, ToSchema)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[serde(rename_all = "camelCase")]
pub struct Submission {
    pub id: Uuid,
    /// `null` once the account is deleted.
    pub author: Option<Person>,
    pub change: Change,
    /// `pending`, `approved`, `rejected` or `withdrawn`.
    pub status: String,
    /// The product it is about. For a new product, set on approval.
    pub product_id: Option<Uuid>,
    /// `null` for a new product and for one that is hidden.
    pub product_name: Option<String>,
    /// What the moderator tells the author.
    pub note: Option<String>,
    /// Published without a review, because the author is trusted.
    pub automatic: bool,
    pub created_at: Timestamp,
    pub decided_at: Option<Timestamp>,
}

#[derive(Clone, Debug, Default, Deserialize, Eq, PartialEq, Serialize, ToSchema)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ApproveRequest {
    pub note: Option<String>,
}

#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize, ToSchema)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct RejectRequest {
    /// Why, for the author.
    pub note: String,
}

/// Why a moderator removes something.
#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize, ToSchema)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ReasonRequest {
    pub reason: String,
}

#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize, ToSchema)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct OutdateRequest {
    /// Why the report no longer describes the product. `null` makes it current again.
    pub reason: Option<String>,
}

#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize, ToSchema)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[serde(rename_all = "camelCase")]
pub struct Contributor {
    pub person: Person,
    pub trusted: bool,
    pub approved: u64,
    pub rejected: u64,
    pub pending: u64,
}

#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize, ToSchema)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct TrustRequest {
    pub trusted: bool,
}

#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize, ToSchema)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[serde(rename_all = "camelCase")]
pub struct PhotoResponse {
    pub id: Uuid,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_changes_by_type() {
        let change: Change = serde_json::from_value(serde_json::json!({
            "type": "problem",
            "productId": Uuid::nil(),
            "message": "The link opens another product.",
        }))
        .expect("valid");
        assert!(matches!(change, Change::Problem { .. }));
        let unknown = serde_json::json!({ "type": "problem", "message": "No product" });
        assert!(serde_json::from_value::<Change>(unknown).is_err());
    }
}
