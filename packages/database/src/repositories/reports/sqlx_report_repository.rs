use async_trait::async_trait;
use indifit_core::{
    DomainResult, PaginatedResult, PaginationOptions, Report, ReportDraft, ReportFilter,
    ReportKind, ReportRepository, Verdict,
};
use jiff_sqlx::Timestamp;
use sqlx::FromRow;
use sqlx::types::Json;
use uuid::Uuid;

use crate::repositories::{count, failed};
use crate::types::DbPool;

#[derive(Clone, Debug)]
pub struct SqlxReportRepository {
    pool: DbPool,
}

#[derive(FromRow)]
struct ReportRow {
    id: Uuid,
    draft: Json<ReportDraft>,
    created_at: Timestamp,
    outdated_reason: Option<String>,
}

impl From<ReportRow> for Report {
    fn from(row: ReportRow) -> Self {
        Self {
            id: row.id,
            draft: row.draft.0,
            created_at: row.created_at.to_jiff(),
            outdated: row.outdated_reason,
        }
    }
}

impl SqlxReportRepository {
    pub fn new(pool: DbPool) -> Self {
        Self { pool }
    }
}

#[async_trait]
impl ReportRepository for SqlxReportRepository {
    async fn list(&self, products: &[Uuid]) -> DomainResult<Vec<Report>> {
        let rows: Vec<ReportRow> = sqlx::query_as(
            "SELECT id, draft, created_at, outdated_reason FROM reports
             WHERE product_id = ANY($1) AND retracted_at IS NULL
             ORDER BY published_on DESC, id",
        )
        .bind(products)
        .fetch_all(&self.pool)
        .await
        .map_err(failed("database.reports.list.failed"))?;
        Ok(rows.into_iter().map(Report::from).collect())
    }

    async fn latest(
        &self,
        filter: ReportFilter,
        page: PaginationOptions,
    ) -> DomainResult<PaginatedResult<Report>> {
        let failed = failed("database.reports.latest.failed");
        let kind = filter.kind.map(ReportKind::as_str);
        let verdict = filter.verdict.map(Verdict::as_str);
        let total: i64 = sqlx::query_scalar(
            "SELECT count(*) FROM reports JOIN products ON products.id = product_id
             WHERE retracted_at IS NULL AND hidden_at IS NULL
               AND ($1::text IS NULL OR reports.kind = $1)
               AND ($2::text IS NULL OR verdict = $2)",
        )
        .bind(kind)
        .bind(verdict)
        .fetch_one(&self.pool)
        .await
        .map_err(&failed)?;
        let rows: Vec<ReportRow> = sqlx::query_as(
            "SELECT reports.id, draft, reports.created_at, outdated_reason
             FROM reports JOIN products ON products.id = product_id
             WHERE retracted_at IS NULL AND hidden_at IS NULL
               AND ($1::text IS NULL OR reports.kind = $1)
               AND ($2::text IS NULL OR verdict = $2)
             ORDER BY published_on DESC, reports.id
             LIMIT $3 OFFSET $4",
        )
        .bind(kind)
        .bind(verdict)
        .bind(i64::from(page.limit))
        .bind(i64::from(page.offset))
        .fetch_all(&self.pool)
        .await
        .map_err(&failed)?;
        Ok(PaginatedResult {
            items: rows.into_iter().map(Report::from).collect(),
            total: count(total),
        })
    }

    async fn outdate(&self, id: Uuid, reason: Option<&str>) -> DomainResult<bool> {
        let changed = sqlx::query(
            "UPDATE reports SET outdated_reason = $2 WHERE id = $1 AND retracted_at IS NULL",
        )
        .bind(id)
        .bind(reason)
        .execute(&self.pool)
        .await
        .map_err(failed("database.reports.outdate.failed"))?;
        Ok(changed.rows_affected() > 0)
    }

    async fn retract(&self, id: Uuid, reason: &str) -> DomainResult<bool> {
        let changed = sqlx::query(
            "UPDATE reports SET retracted_at = now(), retracted_reason = $2
             WHERE id = $1 AND retracted_at IS NULL",
        )
        .bind(id)
        .bind(reason)
        .execute(&self.pool)
        .await
        .map_err(failed("database.reports.retract.failed"))?;
        Ok(changed.rows_affected() > 0)
    }
}
