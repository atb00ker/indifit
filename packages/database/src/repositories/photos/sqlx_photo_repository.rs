use async_trait::async_trait;
use indifit_core::{DomainResult, PhotoRepository};
use uuid::Uuid;

use crate::repositories::{count, failed};
use crate::types::DbPool;

#[derive(Clone, Debug)]
pub struct SqlxPhotoRepository {
    pool: DbPool,
}

impl SqlxPhotoRepository {
    pub fn new(pool: DbPool) -> Self {
        Self { pool }
    }
}

#[async_trait]
impl PhotoRepository for SqlxPhotoRepository {
    async fn save(&self, owner: Uuid, content: &[u8]) -> DomainResult<Uuid> {
        sqlx::query_scalar("INSERT INTO photos (owner_id, content) VALUES ($1, $2) RETURNING id")
            .bind(owner)
            .bind(content)
            .fetch_one(&self.pool)
            .await
            .map_err(failed("database.photos.insert.failed"))
    }

    async fn count(&self, owner: Uuid) -> DomainResult<u64> {
        sqlx::query_scalar(
            "SELECT count(*) FROM photos
             WHERE owner_id = $1 AND created_at > now() - interval '24 hours'",
        )
        .bind(owner)
        .fetch_one(&self.pool)
        .await
        .map(count)
        .map_err(failed("database.photos.count.failed"))
    }

    async fn is_owner(&self, id: Uuid, owner: Uuid) -> DomainResult<bool> {
        sqlx::query_scalar("SELECT EXISTS (SELECT 1 FROM photos WHERE id = $1 AND owner_id = $2)")
            .bind(id)
            .bind(owner)
            .fetch_one(&self.pool)
            .await
            .map_err(failed("database.photos.read.failed"))
    }

    async fn published(&self, id: Uuid) -> DomainResult<Option<Vec<u8>>> {
        sqlx::query_scalar(
            "SELECT content FROM photos
             WHERE id = $1 AND EXISTS (SELECT 1 FROM products
                                       WHERE photo_id = $1 AND hidden_at IS NULL)",
        )
        .bind(id)
        .fetch_optional(&self.pool)
        .await
        .map_err(failed("database.photos.read.failed"))
    }

    async fn get(&self, id: Uuid) -> DomainResult<Option<Vec<u8>>> {
        sqlx::query_scalar("SELECT content FROM photos WHERE id = $1")
            .bind(id)
            .fetch_optional(&self.pool)
            .await
            .map_err(failed("database.photos.read.failed"))
    }

    async fn clean(&self) -> DomainResult<u64> {
        let deleted = sqlx::query(
            "DELETE FROM photos
             WHERE created_at < now() - interval '24 hours'
               AND NOT EXISTS (SELECT 1 FROM products WHERE photo_id = photos.id)
               AND NOT EXISTS (SELECT 1 FROM product_revisions WHERE photo_id = photos.id)
               AND NOT EXISTS (SELECT 1 FROM submissions
                               WHERE status = 'pending'
                                 AND change #>> '{details,photo_id}' = photos.id::text)",
        )
        .execute(&self.pool)
        .await
        .map_err(failed("database.photos.clean.failed"))?;
        Ok(deleted.rows_affected())
    }
}
