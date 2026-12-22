//! `sqlx` implementations of the repository traits (ports) defined in `indifit-core`.
//!
//! One module per aggregate, re-exported here. Map driver errors with
//! `DomainError::internal("database.<area>.<operation>.failed", error)`.

pub mod contributors;
pub mod listings;
pub mod photos;
pub mod products;
pub mod reports;
pub mod submissions;
#[cfg(test)]
mod tests;

use indifit_core::{BoxError, DomainError};

pub use crate::repositories::contributors::SqlxContributorRepository;
pub use crate::repositories::listings::SqlxListingRepository;
pub use crate::repositories::photos::SqlxPhotoRepository;
pub use crate::repositories::products::SqlxProductRepository;
pub use crate::repositories::reports::SqlxReportRepository;
pub use crate::repositories::submissions::SqlxSubmissionRepository;

/// Maps a driver or decoding error under a dotted log key.
fn failed<E: Into<BoxError>>(key: &'static str) -> impl Fn(E) -> DomainError {
    move |error| DomainError::internal(key, error)
}

fn is_unique_violation(error: &sqlx::Error) -> bool {
    error
        .as_database_error()
        .is_some_and(sqlx::error::DatabaseError::is_unique_violation)
}

/// Reads a `count(*)`, which is never negative.
fn count(rows: i64) -> u64 {
    u64::try_from(rows).unwrap_or_default()
}
