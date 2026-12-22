use std::collections::HashSet;
use std::sync::Arc;

use crate::domains::catalog::entities::barcode::Barcode;
use crate::domains::catalog::entities::product::{Details, Kind, Product};
use crate::domains::catalog::repositories::{ProductFilter, ProductRepository};
use crate::domains::catalog::services::catalog_service::{CatalogService, ProductEntry, words};
use crate::domains::listings::entities::listing::Listing;
use crate::domains::listings::repositories::ListingRepository;
use crate::shared::codes::codes;
use crate::{DomainError, DomainResult, PaginationOptions};

const TITLE_LENGTH: usize = 500;
const CANDIDATES: usize = 5;

codes! {
    Confidence, "confidence" {
        /// The barcode or a reviewed link names this product.
        Confirmed = "confirmed",
        /// The title looks like these products. Show them as a guess.
        Possible = "possible",
        None = "none",
    }
}

/// What a shop page says about its product.
#[derive(Clone, Debug, Default, Eq, PartialEq)]
pub struct ShopPage {
    pub url: String,
    pub title: Option<String>,
    pub barcode: Option<String>,
}

#[derive(Clone, Debug, PartialEq)]
pub struct Match {
    pub confidence: Confidence,
    pub listing: Listing,
    /// One product when confirmed, otherwise the best guesses first.
    pub products: Vec<ProductEntry>,
}

/// Finds the product a shop page sells.
pub struct MatchService {
    catalog: Arc<CatalogService>,
    products: Arc<dyn ProductRepository>,
    listings: Arc<dyn ListingRepository>,
}

impl MatchService {
    pub fn new(
        catalog: Arc<CatalogService>,
        products: Arc<dyn ProductRepository>,
        listings: Arc<dyn ListingRepository>,
    ) -> Self {
        Self {
            catalog,
            products,
            listings,
        }
    }

    pub async fn find(&self, page: &ShopPage) -> DomainResult<Match> {
        let listing = Listing::parse(&page.url)?;
        let title = page.title.as_deref().unwrap_or_default();
        if title.len() > TITLE_LENGTH {
            return Err(DomainError::validation(format!(
                "The title has more than {TITLE_LENGTH} characters."
            ))
            .with_field("title"));
        }
        // Shops print their own numbers as barcodes too, so one that is not a barcode is ignored.
        let barcode: Option<Barcode> = page.barcode.as_deref().and_then(|code| code.parse().ok());
        let linked = match self.listings.find(&listing).await? {
            Some(id) => self.products.get(id).await?,
            None => None,
        };
        let printed = match &barcode {
            Some(barcode) => self.products.find(barcode).await?,
            None => None,
        };
        let (confidence, products) = match (linked, printed) {
            // The page changed its product, or the link was wrong: a person has to look.
            (Some(linked), Some(printed)) if linked.id != printed.id => {
                (Confidence::Possible, vec![printed, linked])
            }
            (Some(linked), None) if conflicts(barcode.as_ref(), &linked.details) => {
                (Confidence::Possible, vec![linked])
            }
            (Some(product), _) | (None, Some(product)) => (Confidence::Confirmed, vec![product]),
            (None, None) => {
                let candidates = self.candidates(title).await?;
                let confidence = if candidates.is_empty() {
                    Confidence::None
                } else {
                    Confidence::Possible
                };
                (confidence, candidates)
            }
        };
        Ok(Match {
            confidence,
            listing,
            products: self.catalog.entries(products).await?,
        })
    }

    /// Packaged products whose whole name and brand appear in the title.
    async fn candidates(&self, title: &str) -> DomainResult<Vec<Product>> {
        let title_words: Vec<String> = title
            .split(|symbol: char| !symbol.is_alphanumeric())
            .filter(|word| !word.is_empty())
            .map(str::to_lowercase)
            .collect();
        // Shop titles start with the brand and name; pack sizes and slogans follow.
        let filter = ProductFilter {
            words: title_words.iter().take(2).cloned().collect(),
            kind: Some(Kind::Packaged),
            ..ProductFilter::default()
        };
        if filter.words.is_empty() {
            return Ok(Vec::new());
        }
        let found = self
            .products
            .search(
                &filter,
                PaginationOptions {
                    limit: 50,
                    offset: 0,
                },
            )
            .await?;
        let title_words: HashSet<String> = title_words.into_iter().collect();
        let mut ranked: Vec<_> = found
            .items
            .into_iter()
            .filter_map(|product| {
                let name = words(&product.details.name);
                let brand = words(product.details.brand.as_deref().unwrap_or_default());
                let complete = !name.is_empty()
                    && name
                        .iter()
                        .chain(&brand)
                        .all(|word| title_words.contains(word));
                let size = words(product.details.quantity.as_deref().unwrap_or_default());
                let same_size = size
                    .iter()
                    .filter(|word| title_words.contains(*word))
                    .count();
                complete.then_some((name.len() + same_size, product))
            })
            .collect();
        ranked.sort_by_key(|(score, _)| std::cmp::Reverse(*score));
        Ok(ranked
            .into_iter()
            .take(CANDIDATES)
            .map(|(_, product)| product)
            .collect())
    }
}

/// Whether the page's barcode is for another product than the linked one.
fn conflicts(barcode: Option<&Barcode>, linked: &Details) -> bool {
    matches!((barcode, &linked.barcode), (Some(page), Some(known)) if page != known)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::testing::{MemoryCatalog, details, product};

    const PAGE: &str = "https://blinkit.com/prn/maggi/prid/1234";

    async fn find(catalog: MemoryCatalog, title: &str, barcode: Option<&str>) -> Match {
        let catalog = Arc::new(catalog);
        let reader = CatalogService::new(catalog.clone(), catalog.clone(), catalog.clone());
        MatchService::new(Arc::new(reader), catalog.clone(), catalog)
            .find(&ShopPage {
                url: PAGE.to_owned(),
                title: Some(title.to_owned()),
                barcode: barcode.map(str::to_owned),
            })
            .await
            .expect("answers")
    }

    fn noodles(barcode: Option<&str>) -> Details {
        Details {
            brand: Some("Maggi".to_owned()),
            barcode: barcode.map(|code| code.parse().expect("valid")),
            ..details("Masala Noodles")
        }
    }

    #[tokio::test]
    async fn never_confirms_a_title() {
        let catalog = MemoryCatalog::with([product(noodles(None)), product(details("Oats"))]);
        let found = find(catalog, "Maggi 2-Minute Masala Noodles 70 g", None).await;
        assert_eq!(found.confidence, Confidence::Possible);
        assert_eq!(found.products.len(), 1);
        let catalog = MemoryCatalog::with([product(noodles(None))]);
        let found = find(catalog, "Maggi Atta Noodles", None).await;
        assert_eq!(found.confidence, Confidence::None);
    }

    #[tokio::test]
    async fn confirms_a_barcode_or_a_reviewed_link() {
        let catalog = MemoryCatalog::with([product(noodles(Some("8901058000290")))]);
        let found = find(catalog, "", Some("8901058000290")).await;
        assert_eq!(found.confidence, Confidence::Confirmed);

        let known = product(noodles(Some("8901058000290")));
        let catalog = MemoryCatalog::with([known.clone()]);
        catalog.link(known.id, PAGE);
        let found = find(catalog, "", None).await;
        assert_eq!(found.confidence, Confidence::Confirmed);
    }

    #[tokio::test]
    async fn doubts_a_link_when_the_barcode_disagrees() {
        let known = product(noodles(Some("8901058000290")));
        let catalog = MemoryCatalog::with([known.clone()]);
        catalog.link(known.id, PAGE);
        let found = find(catalog, "", Some("4006381333931")).await;
        assert_eq!(found.confidence, Confidence::Possible);
    }
}
