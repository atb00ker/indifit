use async_trait::async_trait;
use indifit_core::{DomainResult, Listing, ListingRepository, ProductListing};
use uuid::Uuid;

use crate::repositories::failed;
use crate::types::DbPool;

#[derive(Clone, Debug)]
pub struct SqlxListingRepository {
    pool: DbPool,
}

impl SqlxListingRepository {
    pub fn new(pool: DbPool) -> Self {
        Self { pool }
    }
}

#[async_trait]
impl ListingRepository for SqlxListingRepository {
    async fn list(&self, product: Uuid) -> DomainResult<Vec<ProductListing>> {
        let rows: Vec<(Uuid, String, String, String)> = sqlx::query_as(
            "SELECT id, retailer, key, url FROM listings
             WHERE product_id = $1 ORDER BY retailer, key",
        )
        .bind(product)
        .fetch_all(&self.pool)
        .await
        .map_err(failed("database.listings.list.failed"))?;
        rows.into_iter()
            .map(|(id, retailer, key, url)| {
                let retailer = retailer
                    .parse()
                    .map_err(failed("database.listings.retailer.unknown"))?;
                Ok(ProductListing {
                    id,
                    listing: Listing { retailer, key, url },
                })
            })
            .collect()
    }

    async fn find(&self, listing: &Listing) -> DomainResult<Option<Uuid>> {
        sqlx::query_scalar("SELECT product_id FROM listings WHERE retailer = $1 AND key = $2")
            .bind(listing.retailer.as_str())
            .bind(&listing.key)
            .fetch_optional(&self.pool)
            .await
            .map_err(failed("database.listings.find.failed"))
    }

    async fn delete(&self, id: Uuid) -> DomainResult<bool> {
        let deleted = sqlx::query("DELETE FROM listings WHERE id = $1")
            .bind(id)
            .execute(&self.pool)
            .await
            .map_err(failed("database.listings.delete.failed"))?;
        Ok(deleted.rows_affected() > 0)
    }
}
