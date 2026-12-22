use async_trait::async_trait;
use indifit_core::{
    Contributor, ContributorRepository, DomainResult, PaginatedResult, PaginationOptions,
};
use sqlx::FromRow;
use uuid::Uuid;

use crate::repositories::{count, failed};
use crate::types::DbPool;

#[derive(Clone, Debug)]
pub struct SqlxContributorRepository {
    pool: DbPool,
}

#[derive(FromRow)]
struct ContributorRow {
    user_id: Uuid,
    trusted: bool,
    approved: i64,
    rejected: i64,
    pending: i64,
    total: i64,
}

impl SqlxContributorRepository {
    pub fn new(pool: DbPool) -> Self {
        Self { pool }
    }
}

#[async_trait]
impl ContributorRepository for SqlxContributorRepository {
    async fn list(&self, page: PaginationOptions) -> DomainResult<PaginatedResult<Contributor>> {
        let rows: Vec<ContributorRow> = sqlx::query_as(
            "WITH people AS (
               SELECT author_id AS user_id FROM submissions WHERE author_id IS NOT NULL
               UNION
               SELECT user_id FROM trusted_contributors
             )
             SELECT people.user_id,
                    EXISTS (SELECT 1 FROM trusted_contributors trust
                            WHERE trust.user_id = people.user_id) AS trusted,
                    count(*) FILTER (WHERE status = 'approved') AS approved,
                    count(*) FILTER (WHERE status = 'rejected') AS rejected,
                    count(*) FILTER (WHERE status = 'pending') AS pending,
                    (SELECT count(*) FROM people) AS total
             FROM people LEFT JOIN submissions ON author_id = people.user_id
             GROUP BY people.user_id
             ORDER BY approved DESC, people.user_id
             LIMIT $1 OFFSET $2",
        )
        .bind(i64::from(page.limit))
        .bind(i64::from(page.offset))
        .fetch_all(&self.pool)
        .await
        .map_err(failed("database.contributors.list.failed"))?;
        Ok(PaginatedResult {
            total: rows.first().map_or(0, |row| count(row.total)),
            items: rows
                .into_iter()
                .map(|row| Contributor {
                    user_id: row.user_id,
                    trusted: row.trusted,
                    approved: count(row.approved),
                    rejected: count(row.rejected),
                    pending: count(row.pending),
                })
                .collect(),
        })
    }

    async fn is_trusted(&self, user: Uuid) -> DomainResult<bool> {
        sqlx::query_scalar("SELECT EXISTS (SELECT 1 FROM trusted_contributors WHERE user_id = $1)")
            .bind(user)
            .fetch_one(&self.pool)
            .await
            .map_err(failed("database.contributors.read.failed"))
    }

    async fn trust(&self, user: Uuid, trusted: bool, administrator: Uuid) -> DomainResult<bool> {
        let failed = failed("database.contributors.trust.failed");
        if trusted {
            sqlx::query(
                "INSERT INTO trusted_contributors (user_id, granted_by)
                 SELECT id, $2 FROM auth.users WHERE id = $1
                 ON CONFLICT DO NOTHING",
            )
            .bind(user)
            .bind(administrator)
            .execute(&self.pool)
            .await
        } else {
            sqlx::query("DELETE FROM trusted_contributors WHERE user_id = $1")
                .bind(user)
                .execute(&self.pool)
                .await
        }
        .map_err(&failed)?;
        sqlx::query_scalar("SELECT EXISTS (SELECT 1 FROM auth.users WHERE id = $1)")
            .bind(user)
            .fetch_one(&self.pool)
            .await
            .map_err(&failed)
    }
}
