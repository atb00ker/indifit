use async_trait::async_trait;
use uuid::Uuid;

use crate::domains::evidence::entities::report::{Report, ReportKind, Verdict};
use crate::{DomainResult, PaginatedResult, PaginationOptions};

#[derive(Clone, Copy, Debug, Default, Eq, PartialEq)]
pub struct ReportFilter {
    pub kind: Option<ReportKind>,
    pub verdict: Option<Verdict>,
}

/// Published reports of visible products. Retracted ones are not found.
#[async_trait]
pub trait ReportRepository: Send + Sync {
    /// Every report of the given products, newest first.
    async fn list(&self, products: &[Uuid]) -> DomainResult<Vec<Report>>;
    async fn latest(
        &self,
        filter: ReportFilter,
        page: PaginationOptions,
    ) -> DomainResult<PaginatedResult<Report>>;
    /// Marks a report as being about an earlier version of the product, or current again with
    /// `None`. `false` when there is no such report.
    async fn outdate(&self, id: Uuid, reason: Option<&str>) -> DomainResult<bool>;
    /// Takes a wrong report out of the catalog and keeps the reason.
    async fn retract(&self, id: Uuid, reason: &str) -> DomainResult<bool>;
}
