use async_trait::async_trait;
use indifit_core::{
    Approval, Change, DomainResult, Listing, Origin, PaginatedResult, PaginationOptions,
    Publication, ReportDraft, Source, Status, Submission, SubmissionFilter, SubmissionRepository,
};
use jiff_sqlx::{Timestamp, ToSqlx};
use sqlx::types::Json;
use sqlx::{FromRow, PgConnection, QueryBuilder};
use uuid::Uuid;

use crate::repositories::products::{insert_product, replace_details};
use crate::repositories::{count, failed};
use crate::types::DbPool;

const COLUMNS: &str =
    "id, author_id, change, status, product_id, note, automatic, created_at, decided_at";

#[derive(Clone, Debug)]
pub struct SqlxSubmissionRepository {
    pool: DbPool,
}

#[derive(FromRow)]
struct SubmissionRow {
    id: Uuid,
    author_id: Option<Uuid>,
    change: Json<Change>,
    status: String,
    product_id: Option<Uuid>,
    note: Option<String>,
    automatic: bool,
    created_at: Timestamp,
    decided_at: Option<Timestamp>,
}

impl SubmissionRow {
    fn submission(self) -> DomainResult<Submission> {
        Ok(Submission {
            id: self.id,
            author_id: self.author_id,
            change: self.change.0,
            status: self
                .status
                .parse()
                .map_err(failed("database.submissions.status.unknown"))?,
            product_id: self.product_id,
            note: self.note,
            automatic: self.automatic,
            created_at: self.created_at.to_jiff(),
            decided_at: self.decided_at.map(Timestamp::to_jiff),
        })
    }
}

impl SqlxSubmissionRepository {
    pub fn new(pool: DbPool) -> Self {
        Self { pool }
    }

    /// Commits only a published change, so any other result also leaves the submission pending.
    async fn decide(
        &self,
        submission: &Submission,
        approval: Approval,
        note: Option<&str>,
    ) -> Result<Publication, sqlx::Error> {
        let mut transaction = self.pool.begin().await?;
        let reviewer = match approval {
            Approval::Reviewer(reviewer) => Some(reviewer),
            Approval::Automatic => None,
        };
        let decided = sqlx::query(
            "UPDATE submissions
             SET status = 'approved', decided_at = now(), reviewer_id = $2, automatic = $3,
                 note = $4
             WHERE id = $1 AND status = 'pending'",
        )
        .bind(submission.id)
        .bind(reviewer)
        .bind(approval == Approval::Automatic)
        .bind(note)
        .execute(&mut *transaction)
        .await?;
        if decided.rows_affected() == 0 {
            return Ok(Publication::Closed);
        }
        let publication = apply(&mut transaction, &submission.change).await?;
        if let Publication::Published(product) = publication {
            sqlx::query("UPDATE submissions SET product_id = $2 WHERE id = $1")
                .bind(submission.id)
                .bind(product)
                .execute(&mut *transaction)
                .await?;
            transaction.commit().await?;
        }
        Ok(publication)
    }

    async fn close(
        &self,
        id: Uuid,
        status: Status,
        author: Option<Uuid>,
        reviewer: Option<Uuid>,
        note: Option<&str>,
    ) -> Result<bool, sqlx::Error> {
        let closed = sqlx::query(
            "UPDATE submissions
             SET status = $2, decided_at = now(), reviewer_id = $4, note = $5
             WHERE id = $1 AND status = 'pending' AND ($3::uuid IS NULL OR author_id = $3)",
        )
        .bind(id)
        .bind(status.as_str())
        .bind(author)
        .bind(reviewer)
        .bind(note)
        .execute(&self.pool)
        .await?;
        Ok(closed.rows_affected() > 0)
    }
}

async fn apply(connection: &mut PgConnection, change: &Change) -> Result<Publication, sqlx::Error> {
    if let Change::Product { details } = change {
        let origin = Origin {
            source: Source::Community,
            reference: None,
            url: None,
            updated_at: None,
        };
        let product = insert_product(connection, details, &origin, None).await?;
        return Ok(product.map_or(Publication::BarcodeTaken, Publication::Published));
    }
    let product = change.product_id().unwrap_or_default();
    // The lock keeps two corrections of one product apart.
    let current: Option<i32> = sqlx::query_scalar(
        "SELECT revision FROM products WHERE id = $1 AND hidden_at IS NULL FOR UPDATE",
    )
    .bind(product)
    .fetch_optional(&mut *connection)
    .await?;
    let Some(current) = current else {
        return Ok(match change {
            Change::Problem { .. } => Publication::Published(product),
            _ => Publication::ProductMissing,
        });
    };
    let applied = match change {
        Change::Correction { revision, .. } if *revision != current => {
            return Ok(Publication::Outdated);
        }
        Change::Correction {
            details, reason, ..
        } => {
            if !replace_details(connection, product, current, details, reason).await? {
                return Ok(Publication::BarcodeTaken);
            }
            sqlx::query("UPDATE products SET corrected_at = now() WHERE id = $1")
                .bind(product)
                .execute(connection)
                .await?;
            true
        }
        Change::Report { report } => insert_report(connection, report).await?,
        Change::Listing { listing, .. } => insert_listing(connection, product, listing).await?,
        Change::Problem { .. } | Change::Product { .. } => true,
    };
    Ok(if applied {
        Publication::Published(product)
    } else {
        Publication::Repeated
    })
}

async fn insert_report(
    connection: &mut PgConnection,
    report: &ReportDraft,
) -> Result<bool, sqlx::Error> {
    let inserted = sqlx::query(
        "INSERT INTO reports (product_id, published_on, draft) VALUES ($1, $2, $3)
         ON CONFLICT DO NOTHING",
    )
    .bind(report.product_id)
    .bind(report.published_on.to_sqlx())
    .bind(Json(report))
    .execute(connection)
    .await?;
    Ok(inserted.rows_affected() > 0)
}

async fn insert_listing(
    connection: &mut PgConnection,
    product: Uuid,
    listing: &Listing,
) -> Result<bool, sqlx::Error> {
    let inserted = sqlx::query(
        "INSERT INTO listings (product_id, retailer, key, url) VALUES ($1, $2, $3, $4)
         ON CONFLICT DO NOTHING",
    )
    .bind(product)
    .bind(listing.retailer.as_str())
    .bind(&listing.key)
    .bind(&listing.url)
    .execute(connection)
    .await?;
    Ok(inserted.rows_affected() > 0)
}

#[async_trait]
impl SubmissionRepository for SqlxSubmissionRepository {
    async fn create(&self, author: Uuid, change: &Change) -> DomainResult<Submission> {
        let row: SubmissionRow =
            QueryBuilder::new("INSERT INTO submissions (author_id, change, product_id) VALUES (")
                .push_bind(author)
                .push(", ")
                .push_bind(Json(change))
                .push(", ")
                .push_bind(change.product_id())
                .push(") RETURNING ")
                .push(COLUMNS)
                .build_query_as()
                .fetch_one(&self.pool)
                .await
                .map_err(failed("database.submissions.insert.failed"))?;
        row.submission()
    }

    async fn get(&self, id: Uuid) -> DomainResult<Option<Submission>> {
        let row: Option<SubmissionRow> = QueryBuilder::new("SELECT ")
            .push(COLUMNS)
            .push(" FROM submissions WHERE id = ")
            .push_bind(id)
            .build_query_as()
            .fetch_optional(&self.pool)
            .await
            .map_err(failed("database.submissions.read.failed"))?;
        row.map(SubmissionRow::submission).transpose()
    }

    async fn list(
        &self,
        filter: SubmissionFilter,
        page: PaginationOptions,
    ) -> DomainResult<PaginatedResult<Submission>> {
        let failed = failed("database.submissions.list.failed");
        let filtered = |start: &str| {
            let mut query = QueryBuilder::new(start);
            query.push(" FROM submissions WHERE true");
            if let Some(author) = filter.author_id {
                query.push(" AND author_id = ").push_bind(author);
            }
            if let Some(status) = filter.status {
                query.push(" AND status = ").push_bind(status.as_str());
            }
            query
        };
        let total: i64 = filtered("SELECT count(*)")
            .build_query_scalar()
            .fetch_one(&self.pool)
            .await
            .map_err(&failed)?;
        let order = if filter.author_id.is_some() {
            " ORDER BY created_at DESC, id"
        } else {
            " ORDER BY created_at, id"
        };
        let rows: Vec<SubmissionRow> = filtered(&format!("SELECT {COLUMNS}"))
            .push(order)
            .push(" LIMIT ")
            .push_bind(i64::from(page.limit))
            .push(" OFFSET ")
            .push_bind(i64::from(page.offset))
            .build_query_as()
            .fetch_all(&self.pool)
            .await
            .map_err(&failed)?;
        Ok(PaginatedResult {
            items: rows
                .into_iter()
                .map(SubmissionRow::submission)
                .collect::<DomainResult<_>>()?,
            total: count(total),
        })
    }

    async fn count(&self, author: Uuid) -> DomainResult<u64> {
        sqlx::query_scalar(
            "SELECT count(*) FROM submissions
             WHERE author_id = $1 AND created_at > now() - interval '24 hours'",
        )
        .bind(author)
        .fetch_one(&self.pool)
        .await
        .map(count)
        .map_err(failed("database.submissions.count.failed"))
    }

    async fn withdraw(&self, id: Uuid, author: Uuid) -> DomainResult<bool> {
        self.close(id, Status::Withdrawn, Some(author), None, None)
            .await
            .map_err(failed("database.submissions.withdraw.failed"))
    }

    async fn reject(&self, id: Uuid, reviewer: Uuid, note: &str) -> DomainResult<bool> {
        self.close(id, Status::Rejected, None, Some(reviewer), Some(note))
            .await
            .map_err(failed("database.submissions.reject.failed"))
    }

    async fn publish(
        &self,
        submission: &Submission,
        approval: Approval,
        note: Option<&str>,
    ) -> DomainResult<Publication> {
        self.decide(submission, approval, note)
            .await
            .map_err(failed("database.submissions.publish.failed"))
    }
}
