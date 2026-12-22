use std::collections::BTreeSet;

use async_trait::async_trait;
use uuid::Uuid;

use crate::domains::catalog::entities::barcode::Barcode;
use crate::domains::catalog::entities::product::{
    Category, ImportCount, ImportRecord, Kind, Product, Revision, Source,
};
use crate::shared::codes::codes;
use crate::{DomainResult, PaginatedResult, PaginationOptions};

codes! {
    /// Which published tests a product must have. Outdated ones do not count.
    TestFilter, "tests" {
        Any = "any",
        Failed = "failed",
    }
}

/// What a search looks for. Every filter that is set must match.
#[derive(Clone, Debug, Default, Eq, PartialEq)]
pub struct ProductFilter {
    /// Words of the name, brand or another name of the product, in lower case. A small typing error still finds it.
    pub words: Vec<String>,
    pub kind: Option<Kind>,
    pub category: Option<Category>,
    pub source: Option<Source>,
    pub tests: Option<TestFilter>,
}

/// Published products. Hidden ones are not found by any method.
#[async_trait]
pub trait ProductRepository: Send + Sync {
    /// Best match first.
    async fn search(
        &self,
        filter: &ProductFilter,
        page: PaginationOptions,
    ) -> DomainResult<PaginatedResult<Product>>;
    async fn get(&self, id: Uuid) -> DomainResult<Option<Product>>;
    async fn list(&self, ids: &[Uuid]) -> DomainResult<Vec<Product>>;
    async fn find(&self, barcode: &Barcode) -> DomainResult<Option<Product>>;
    /// Packaged products whose title words are all among these, the most words first.
    async fn titled(&self, words: &BTreeSet<String>, limit: u32) -> DomainResult<Vec<Product>>;
    /// Products per category, without the empty ones.
    async fn categories(&self) -> DomainResult<Vec<(Category, u64)>>;
    /// Earlier versions, newest first.
    async fn revisions(&self, id: Uuid) -> DomainResult<Vec<Revision>>;
    /// Takes a product out of the catalog. `false` when it is not there.
    async fn hide(&self, id: Uuid, reason: &str) -> DomainResult<bool>;
    /// Adds new records and refreshes known ones, by source and reference.
    async fn import(&self, records: &[ImportRecord]) -> DomainResult<ImportCount>;
    /// Up to `limit` products after `last` in id order, for an export.
    async fn export(&self, last: Option<Uuid>, limit: u32) -> DomainResult<Vec<Product>>;
}
