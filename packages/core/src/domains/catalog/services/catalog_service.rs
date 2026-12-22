use std::collections::HashMap;
use std::sync::Arc;

use uuid::Uuid;

use crate::domains::catalog::entities::barcode::Barcode;
use crate::domains::catalog::entities::product::{Category, Product, Revision};
use crate::domains::catalog::repositories::{ProductFilter, ProductRepository};
use crate::domains::evidence::entities::report::Report;
use crate::domains::evidence::entities::summary::{EvidenceSummary, summarize};
use crate::domains::evidence::repositories::{ReportFilter, ReportRepository};
use crate::domains::listings::entities::listing::ProductListing;
use crate::domains::listings::repositories::ListingRepository;
use crate::{DomainError, DomainResult, PaginatedResult, PaginationOptions};

const WORDS_MAX: usize = 8;
const QUERY_LENGTH: usize = 200;
const PAGE_MAX: u32 = 50;
const OFFSET_MAX: u32 = 10_000;

/// A product in a list, with what independent reports say about it.
#[derive(Clone, Debug, PartialEq)]
pub struct ProductEntry {
    pub product: Product,
    pub evidence: EvidenceSummary,
}

/// Everything a product page shows.
#[derive(Clone, Debug, PartialEq)]
pub struct ProductPage {
    pub product: Product,
    pub evidence: EvidenceSummary,
    /// Newest first, outdated ones included.
    pub reports: Vec<Report>,
    pub listings: Vec<ProductListing>,
}

/// Reads the public catalog.
pub struct CatalogService {
    products: Arc<dyn ProductRepository>,
    reports: Arc<dyn ReportRepository>,
    listings: Arc<dyn ListingRepository>,
}

impl CatalogService {
    pub fn new(
        products: Arc<dyn ProductRepository>,
        reports: Arc<dyn ReportRepository>,
        listings: Arc<dyn ListingRepository>,
    ) -> Self {
        Self {
            products,
            reports,
            listings,
        }
    }

    /// The names of the published products among `ids`.
    pub async fn names(&self, ids: &[Uuid]) -> DomainResult<HashMap<Uuid, String>> {
        let products = self.products.list(ids).await?;
        Ok(products
            .into_iter()
            .map(|product| (product.id, product.details.name))
            .collect())
    }

    /// Searches by name, brand or barcode. A query that is a barcode finds only that product.
    pub async fn search(
        &self,
        query: &str,
        filter: ProductFilter,
        page: PaginationOptions,
    ) -> DomainResult<PaginatedResult<ProductEntry>> {
        let page = checked_page(page)?;
        if query.len() > QUERY_LENGTH {
            return Err(DomainError::validation(format!(
                "Search for at most {QUERY_LENGTH} characters."
            ))
            .with_field("query"));
        }
        if let Ok(barcode) = query.parse::<Barcode>() {
            let product = self.products.find(&barcode).await?;
            let total = u64::from(product.is_some());
            let items = product.into_iter().skip(page.offset as usize).collect();
            return Ok(PaginatedResult {
                items: self.entries(items).await?,
                total,
            });
        }
        let filter = ProductFilter {
            words: words(query),
            ..filter
        };
        let found = self.products.search(&filter, page).await?;
        Ok(PaginatedResult {
            items: self.entries(found.items).await?,
            total: found.total,
        })
    }

    pub async fn get(&self, id: Uuid) -> DomainResult<ProductPage> {
        let product = self
            .products
            .get(id)
            .await?
            .ok_or_else(|| DomainError::not_found("Product", id.to_string()))?;
        self.page(product).await
    }

    pub async fn find(&self, barcode: &str) -> DomainResult<ProductPage> {
        let barcode: Barcode = barcode.parse()?;
        let product = self
            .products
            .find(&barcode)
            .await?
            .ok_or_else(|| DomainError::not_found("Product", barcode.to_string()))?;
        self.page(product).await
    }

    /// Every category with its number of products, also the empty ones.
    pub async fn categories(&self) -> DomainResult<Vec<(Category, u64)>> {
        let counts: HashMap<Category, u64> =
            self.products.categories().await?.into_iter().collect();
        Ok(Category::ALL
            .iter()
            .map(|category| (*category, counts.get(category).copied().unwrap_or_default()))
            .collect())
    }

    pub async fn revisions(&self, id: Uuid) -> DomainResult<Vec<Revision>> {
        if self.products.get(id).await?.is_none() {
            return Err(DomainError::not_found("Product", id.to_string()));
        }
        self.products.revisions(id).await
    }

    /// The newest reports, each with its product.
    pub async fn reports(
        &self,
        filter: ReportFilter,
        page: PaginationOptions,
    ) -> DomainResult<PaginatedResult<(Report, Product)>> {
        let found = self.reports.latest(filter, checked_page(page)?).await?;
        let ids: Vec<Uuid> = found
            .items
            .iter()
            .map(|report| report.draft.product_id)
            .collect();
        let products: HashMap<Uuid, Product> = self
            .products
            .list(&ids)
            .await?
            .into_iter()
            .map(|product| (product.id, product))
            .collect();
        let items = found
            .items
            .into_iter()
            .filter_map(|report| {
                let product = products.get(&report.draft.product_id)?.clone();
                Some((report, product))
            })
            .collect();
        Ok(PaginatedResult {
            items,
            total: found.total,
        })
    }

    /// Adds the evidence to `products`, keeping their order.
    pub(crate) async fn entries(&self, products: Vec<Product>) -> DomainResult<Vec<ProductEntry>> {
        let ids: Vec<Uuid> = products.iter().map(|product| product.id).collect();
        let mut reports: HashMap<Uuid, Vec<Report>> = HashMap::new();
        for report in self.reports.list(&ids).await? {
            reports
                .entry(report.draft.product_id)
                .or_default()
                .push(report);
        }
        Ok(products
            .into_iter()
            .map(|product| ProductEntry {
                evidence: summarize(reports.get(&product.id).into_iter().flatten()),
                product,
            })
            .collect())
    }

    async fn page(&self, product: Product) -> DomainResult<ProductPage> {
        let reports = self.reports.list(&[product.id]).await?;
        let listings = self.listings.list(product.id).await?;
        Ok(ProductPage {
            evidence: summarize(&reports),
            product,
            reports,
            listings,
        })
    }
}

/// The words of a query in lower case, without punctuation around them.
pub(crate) fn words(query: &str) -> Vec<String> {
    query
        .split(|symbol: char| !symbol.is_alphanumeric())
        .filter(|word| !word.is_empty())
        .take(WORDS_MAX)
        .map(str::to_lowercase)
        .collect()
}

pub(crate) fn checked_page(page: PaginationOptions) -> DomainResult<PaginationOptions> {
    if !(1..=PAGE_MAX).contains(&page.limit) {
        return Err(
            DomainError::validation(format!("Ask for 1 to {PAGE_MAX} entries."))
                .with_field("limit"),
        );
    }
    if page.offset > OFFSET_MAX {
        return Err(DomainError::validation(
            "Only the first 10000 results can be read. Search for something narrower.",
        )
        .with_field("offset"));
    }
    Ok(page)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domains::evidence::entities::summary::Standing;
    use crate::testing::{MemoryCatalog, details, product};

    fn service(catalog: &Arc<MemoryCatalog>) -> CatalogService {
        CatalogService::new(catalog.clone(), catalog.clone(), catalog.clone())
    }

    #[tokio::test]
    async fn finds_one_product_by_barcode() {
        let mut noodles = details("Maggi Noodles");
        noodles.barcode = Some("8901058000290".parse().expect("valid"));
        let catalog = Arc::new(MemoryCatalog::with([
            product(noodles),
            product(details("Oats")),
        ]));
        let found = service(&catalog)
            .search(
                "8901058000290",
                ProductFilter::default(),
                PaginationOptions::default(),
            )
            .await
            .expect("found");
        assert_eq!(found.total, 1);
        assert_eq!(found.items[0].product.details.name, "Maggi Noodles");
        assert_eq!(found.items[0].evidence.standing, Standing::Untested);
        assert!(service(&catalog).find("8901058000290").await.is_ok());
        assert!(service(&catalog).find("4006381333931").await.is_err());
    }

    #[tokio::test]
    async fn bounds_pages() {
        let catalog = Arc::new(MemoryCatalog::default());
        for (limit, offset) in [(0, 0), (51, 0), (10, 10_001)] {
            let page = PaginationOptions { limit, offset };
            let refused = service(&catalog)
                .search("", ProductFilter::default(), page)
                .await;
            assert!(refused.is_err(), "{limit} {offset}");
        }
    }

    #[tokio::test]
    async fn lists_empty_categories() {
        let catalog = Arc::new(MemoryCatalog::default());
        let categories = service(&catalog).categories().await.expect("read");
        assert_eq!(categories.len(), Category::ALL.len());
    }

    #[test]
    fn splits_queries() {
        assert_eq!(words(" MAGGI, 2-Minute "), ["maggi", "2", "minute"]);
        assert_eq!(words("आम"), ["आम"]);
    }
}
