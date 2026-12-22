use jiff::Timestamp;
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::domains::catalog::entities::product::Details;
use crate::domains::evidence::entities::report::ReportDraft;
use crate::domains::listings::entities::listing::Listing;
use crate::shared::codes::codes;

codes! {
    Status, "status" {
        Pending = "pending",
        Approved = "approved",
        Rejected = "rejected",
        /// Taken back by its author before a decision.
        Withdrawn = "withdrawn",
    }
}

/// What a submission would change. Nothing of it is public before approval.
#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
#[serde(tag = "type", rename_all = "kebab-case")]
pub enum Change {
    /// A product the catalog does not have.
    Product {
        details: Details,
    },
    /// New details for a product, based on one revision of it.
    Correction {
        product_id: Uuid,
        revision: i32,
        details: Details,
        /// Where the new facts come from, for example the pack.
        reason: String,
    },
    Report {
        report: ReportDraft,
    },
    /// The page of a product in a shop.
    Listing {
        product_id: Uuid,
        listing: Listing,
    },
    /// Something is wrong and a person has to look: a mismatched shop page, an old report, a
    /// product listed twice. Approving it changes nothing by itself.
    Problem {
        product_id: Uuid,
        message: String,
    },
}

impl Change {
    /// The product it is about, unless it adds one.
    pub fn product_id(&self) -> Option<Uuid> {
        match self {
            Self::Product { .. } => None,
            Self::Report { report } => Some(report.product_id),
            Self::Correction { product_id, .. }
            | Self::Listing { product_id, .. }
            | Self::Problem { product_id, .. } => Some(*product_id),
        }
    }

    pub fn photo_id(&self) -> Option<Uuid> {
        match self {
            Self::Product { details } | Self::Correction { details, .. } => details.photo_id,
            _ => None,
        }
    }
}

#[derive(Clone, Debug, PartialEq)]
pub struct Submission {
    pub id: Uuid,
    /// `None` once the author's account is deleted.
    pub author_id: Option<Uuid>,
    pub change: Change,
    pub status: Status,
    /// The product it is about. For a new product, set on approval.
    pub product_id: Option<Uuid>,
    /// What the reviewer tells the author.
    pub note: Option<String>,
    /// Published at once because its author is trusted, without a reviewer.
    pub automatic: bool,
    pub created_at: Timestamp,
    pub decided_at: Option<Timestamp>,
}

/// A person who submitted something, with the history an administrator bases trust on.
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub struct Contributor {
    pub user_id: Uuid,
    pub trusted: bool,
    pub approved: u64,
    pub rejected: u64,
    pub pending: u64,
}
