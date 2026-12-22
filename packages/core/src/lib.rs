//! Domain layer: entities, services, repository ports, and shared errors.
//!
//! Add business domains under `src/domains/<name>/` and re-export them here.
//! See `docs/adr/001-domain-driven-design.md` for the layout and workflow.
//!
//! This crate must not depend on HTTP, database, or logging implementations.

pub mod domains;
pub mod ports;
pub mod shared;
#[cfg(test)]
mod testing;

pub use crate::domains::catalog::entities::barcode::Barcode;
pub use crate::domains::catalog::entities::guidance::{
    DailyShare, Level, NutrientLevel, daily_shares, levels,
};
pub use crate::domains::catalog::entities::nutrition::{Basis, Nutrient, Nutrition, Unit};
pub use crate::domains::catalog::entities::product::{
    Category, Details, ImportCount, ImportRecord, Kind, Origin, Product, Revision, Source,
};
pub use crate::domains::catalog::repositories::{ProductFilter, ProductRepository, TestFilter};
pub use crate::domains::catalog::services::catalog_service::{
    CatalogService, ProductEntry, ProductPage,
};
pub use crate::domains::contributions::entities::actor::{Actor, Role};
pub use crate::domains::contributions::entities::submission::{
    Change, Contributor, Status, Submission,
};
pub use crate::domains::contributions::repositories::{
    Approval, ContributorRepository, PhotoRepository, Publication, SubmissionFilter,
    SubmissionRepository,
};
pub use crate::domains::contributions::services::contribution_service::{
    ContributionService, ContributionStores,
};
pub use crate::domains::contributions::services::photo_service::{PhotoCleaner, PhotoService};
pub use crate::domains::evidence::entities::report::{Report, ReportDraft, ReportKind, Verdict};
pub use crate::domains::evidence::entities::summary::{
    EvidenceSummary, Standing, Tally, summarize,
};
pub use crate::domains::evidence::repositories::{ReportFilter, ReportRepository};
pub use crate::domains::listings::entities::listing::{Listing, ProductListing, Retailer};
pub use crate::domains::listings::repositories::ListingRepository;
pub use crate::domains::listings::services::match_service::{
    Confidence, Match, MatchService, ShopPage,
};
pub use crate::ports::logger::LogLevel;
pub use crate::shared::constants::DEFAULT_PAGE_SIZE;
pub use crate::shared::errors::{BoxError, Context, DomainError, DomainResult};
pub use crate::shared::types::{Environment, PaginatedResult, PaginationOptions};
