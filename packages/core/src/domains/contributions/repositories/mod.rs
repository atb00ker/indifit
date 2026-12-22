use async_trait::async_trait;
use uuid::Uuid;

use crate::domains::contributions::entities::submission::{
    Change, Contributor, Status, Submission,
};
use crate::{DomainResult, PaginatedResult, PaginationOptions};

#[derive(Clone, Copy, Debug, Default, Eq, PartialEq)]
pub struct SubmissionFilter {
    pub author_id: Option<Uuid>,
    pub status: Option<Status>,
}

/// Who publishes a submission.
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Approval {
    Reviewer(Uuid),
    /// The author is trusted.
    Automatic,
}

/// The result of publishing a submission. Anything but `Published` changed nothing.
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Publication {
    /// With the product it added or changed.
    Published(Uuid),
    /// Decided or withdrawn in the meantime.
    Closed,
    /// The product changed after the correction was written.
    Outdated,
    /// The product is not in the catalog any more.
    ProductMissing,
    /// Another product has the barcode.
    BarcodeTaken,
    /// The report or shop page is already there.
    Repeated,
}

#[async_trait]
pub trait SubmissionRepository: Send + Sync {
    async fn create(&self, author: Uuid, change: &Change) -> DomainResult<Submission>;
    async fn get(&self, id: Uuid) -> DomainResult<Option<Submission>>;
    /// Newest first for an author, oldest first for a review queue.
    async fn list(
        &self,
        filter: SubmissionFilter,
        page: PaginationOptions,
    ) -> DomainResult<PaginatedResult<Submission>>;
    /// How many submissions the author made in the last 24 hours.
    async fn count(&self, author: Uuid) -> DomainResult<u64>;
    /// Closes the author's own pending submission. `false` when there is none.
    async fn withdraw(&self, id: Uuid, author: Uuid) -> DomainResult<bool>;
    /// `false` when it is not pending any more.
    async fn reject(&self, id: Uuid, reviewer: Uuid, note: &str) -> DomainResult<bool>;
    /// Decides a pending submission and applies its change, both or neither.
    async fn publish(
        &self,
        submission: &Submission,
        approval: Approval,
        note: Option<&str>,
    ) -> DomainResult<Publication>;
}

#[async_trait]
pub trait ContributorRepository: Send + Sync {
    /// Everyone who submitted something or is trusted, most approved first.
    async fn list(&self, page: PaginationOptions) -> DomainResult<PaginatedResult<Contributor>>;
    async fn is_trusted(&self, user: Uuid) -> DomainResult<bool>;
    /// `false` when there is no such account.
    async fn trust(&self, user: Uuid, trusted: bool, administrator: Uuid) -> DomainResult<bool>;
}

/// Uploaded photos, always JPEG.
#[async_trait]
pub trait PhotoRepository: Send + Sync {
    async fn save(&self, owner: Uuid, content: &[u8]) -> DomainResult<Uuid>;
    /// How many photos the owner uploaded in the last 24 hours.
    async fn count(&self, owner: Uuid) -> DomainResult<u64>;
    async fn is_owner(&self, id: Uuid, owner: Uuid) -> DomainResult<bool>;
    /// A photo of a published product.
    async fn published(&self, id: Uuid) -> DomainResult<Option<Vec<u8>>>;
    /// Any photo, for its owner and for reviewers.
    async fn get(&self, id: Uuid) -> DomainResult<Option<Vec<u8>>>;
    /// Deletes photos older than a day that no product, earlier version or pending submission
    /// uses.
    async fn clean(&self) -> DomainResult<u64>;
}
