use async_trait::async_trait;
use uuid::Uuid;

use crate::DomainResult;
use crate::domains::listings::entities::listing::{Listing, ProductListing};

/// Links between products and their pages in shops.
#[async_trait]
pub trait ListingRepository: Send + Sync {
    async fn list(&self, product: Uuid) -> DomainResult<Vec<ProductListing>>;
    /// The product a shop page is linked to.
    async fn find(&self, listing: &Listing) -> DomainResult<Option<Uuid>>;
    /// `false` when there is no such link.
    async fn delete(&self, id: Uuid) -> DomainResult<bool>;
}
