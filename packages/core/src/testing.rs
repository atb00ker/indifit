//! Fixtures and an in-memory catalog for the unit tests of this crate.

use std::cmp::Reverse;
use std::collections::BTreeSet;
use std::sync::Mutex;

use async_trait::async_trait;
use jiff::Timestamp;
use uuid::Uuid;

use crate::domains::catalog::entities::barcode::Barcode;
use crate::domains::catalog::entities::product::{
    Category, Details, ImportCount, ImportRecord, Kind, Origin, Product, Revision, Source,
};
use crate::domains::catalog::repositories::{ProductFilter, ProductRepository};
use crate::domains::evidence::entities::report::{Report, ReportDraft, ReportKind, Verdict};
use crate::domains::evidence::repositories::{ReportFilter, ReportRepository};
use crate::domains::listings::entities::listing::{Listing, ProductListing};
use crate::domains::listings::repositories::ListingRepository;
use crate::{DomainResult, PaginatedResult, PaginationOptions};

pub fn details(name: &str) -> Details {
    Details {
        kind: Kind::Packaged,
        category: Category::Noodles,
        name: name.to_owned(),
        brand: None,
        quantity: Some("70 g".to_owned()),
        barcode: None,
        description: None,
        aliases: Vec::new(),
        ingredients: None,
        allergens: Vec::new(),
        nutrition: None,
        serving: None,
        photo_id: None,
    }
}

pub fn product(details: Details) -> Product {
    Product {
        id: Uuid::new_v4(),
        details,
        origin: Origin {
            source: Source::Community,
            reference: None,
            url: None,
            updated_at: None,
        },
        image_url: None,
        revision: 1,
        created_at: Timestamp::UNIX_EPOCH,
        updated_at: Timestamp::UNIX_EPOCH,
        corrected_at: None,
    }
}

pub fn report(kind: ReportKind, verdict: Verdict) -> Report {
    Report {
        id: Uuid::new_v4(),
        draft: ReportDraft {
            product_id: Uuid::nil(),
            kind,
            verdict,
            title: "Protein test".to_owned(),
            summary: "The protein matches the label.".to_owned(),
            publisher: "Example Lab".to_owned(),
            tested_by: Some("Example Lab".to_owned()),
            sample: None,
            url: "https://lab.example.com/report".to_owned(),
            published_on: jiff::civil::date(2026, 1, 2),
        },
        created_at: Timestamp::UNIX_EPOCH,
        outdated: None,
    }
}

#[derive(Default)]
pub struct MemoryCatalog {
    products: Vec<Product>,
    links: Mutex<Vec<(Uuid, Listing)>>,
}

impl MemoryCatalog {
    pub fn with(products: impl IntoIterator<Item = Product>) -> Self {
        Self {
            products: products.into_iter().collect(),
            links: Mutex::default(),
        }
    }

    pub fn link(&self, product: Uuid, address: &str) {
        let listing = Listing::parse(address).expect("a product page");
        self.links
            .lock()
            .expect("unlocked")
            .push((product, listing));
    }
}

#[async_trait]
impl ProductRepository for MemoryCatalog {
    async fn search(
        &self,
        filter: &ProductFilter,
        _page: PaginationOptions,
    ) -> DomainResult<PaginatedResult<Product>> {
        let items: Vec<Product> = self
            .products
            .iter()
            .filter(|product| {
                let text = product.details.search_text();
                filter.words.iter().any(|word| text.contains(word))
            })
            .cloned()
            .collect();
        Ok(PaginatedResult {
            total: items.len() as u64,
            items,
        })
    }

    async fn get(&self, id: Uuid) -> DomainResult<Option<Product>> {
        Ok(ProductRepository::list(self, &[id]).await?.pop())
    }

    async fn list(&self, ids: &[Uuid]) -> DomainResult<Vec<Product>> {
        let known = self.products.iter();
        Ok(known
            .filter(|product| ids.contains(&product.id))
            .cloned()
            .collect())
    }

    async fn find(&self, barcode: &Barcode) -> DomainResult<Option<Product>> {
        let mut known = self.products.iter();
        Ok(known
            .find(|product| product.details.barcode.as_ref() == Some(barcode))
            .cloned())
    }

    async fn titled(&self, words: &BTreeSet<String>, limit: u32) -> DomainResult<Vec<Product>> {
        let mut found: Vec<Product> = self
            .products
            .iter()
            .filter(|product| product.details.kind == Kind::Packaged)
            .filter(|product| {
                let title = product.details.title_words();
                !title.is_empty() && title.is_subset(words)
            })
            .cloned()
            .collect();
        found.sort_by_key(|product| Reverse(product.details.title_words().len()));
        found.truncate(limit as usize);
        Ok(found)
    }

    async fn categories(&self) -> DomainResult<Vec<(Category, u64)>> {
        Ok(Vec::new())
    }

    async fn revisions(&self, _id: Uuid) -> DomainResult<Vec<Revision>> {
        Ok(Vec::new())
    }

    async fn hide(&self, _id: Uuid, _reason: &str) -> DomainResult<bool> {
        Ok(false)
    }

    async fn import(&self, _records: &[ImportRecord]) -> DomainResult<ImportCount> {
        Ok(ImportCount::default())
    }

    async fn export(&self, _last: Option<Uuid>, _limit: u32) -> DomainResult<Vec<Product>> {
        Ok(self.products.clone())
    }
}

#[async_trait]
impl ReportRepository for MemoryCatalog {
    async fn list(&self, _products: &[Uuid]) -> DomainResult<Vec<Report>> {
        Ok(Vec::new())
    }

    async fn latest(
        &self,
        _filter: ReportFilter,
        _page: PaginationOptions,
    ) -> DomainResult<PaginatedResult<Report>> {
        Ok(PaginatedResult {
            items: Vec::new(),
            total: 0,
        })
    }

    async fn outdate(&self, _id: Uuid, _reason: Option<&str>) -> DomainResult<bool> {
        Ok(false)
    }

    async fn retract(&self, _id: Uuid, _reason: &str) -> DomainResult<bool> {
        Ok(false)
    }
}

#[async_trait]
impl ListingRepository for MemoryCatalog {
    async fn list(&self, _product: Uuid) -> DomainResult<Vec<ProductListing>> {
        Ok(Vec::new())
    }

    async fn find(&self, listing: &Listing) -> DomainResult<Option<Uuid>> {
        let links = self.links.lock().expect("unlocked");
        Ok(links
            .iter()
            .find(|(_, known)| known == listing)
            .map(|(product, _)| *product))
    }

    async fn delete(&self, _id: Uuid) -> DomainResult<bool> {
        Ok(false)
    }
}
