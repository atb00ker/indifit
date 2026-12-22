use std::collections::{BTreeSet, HashMap};

use async_trait::async_trait;
use indifit_core::{
    Barcode, Category, Details, DomainResult, ImportCount, ImportRecord, Kind, Origin,
    PaginatedResult, PaginationOptions, Product, ProductFilter, ProductRepository, ReportKind,
    Revision, Source, TestFilter, Verdict,
};
use jiff_sqlx::{Timestamp, ToSqlx};
use sqlx::types::Json;
use sqlx::{FromRow, PgConnection, Postgres, QueryBuilder};
use uuid::Uuid;

use crate::repositories::{count, failed, is_unique_violation};
use crate::types::DbPool;

/// Loose enough for a missing or swapped letter in a short name.
const TYPO_THRESHOLD: &str = "SET LOCAL pg_trgm.word_similarity_threshold = 0.45";

const COLUMNS: &str = "id, details, source, source_reference, source_url, source_updated_at, \
     image_url, revision, created_at, updated_at, corrected_at";

#[derive(Clone, Debug)]
pub struct SqlxProductRepository {
    pool: DbPool,
}

#[derive(FromRow)]
struct ProductRow {
    id: Uuid,
    details: Json<Details>,
    source: String,
    source_reference: Option<String>,
    source_url: Option<String>,
    source_updated_at: Option<Timestamp>,
    image_url: Option<String>,
    revision: i32,
    created_at: Timestamp,
    updated_at: Timestamp,
    corrected_at: Option<Timestamp>,
}

impl ProductRow {
    fn product(self) -> DomainResult<Product> {
        Ok(Product {
            id: self.id,
            details: self.details.0,
            origin: Origin {
                source: self
                    .source
                    .parse()
                    .map_err(failed("database.products.source.unknown"))?,
                reference: self.source_reference,
                url: self.source_url,
                updated_at: self.source_updated_at.map(Timestamp::to_jiff),
            },
            image_url: self.image_url,
            revision: self.revision,
            created_at: self.created_at.to_jiff(),
            updated_at: self.updated_at.to_jiff(),
            corrected_at: self.corrected_at.map(Timestamp::to_jiff),
        })
    }
}

impl SqlxProductRepository {
    pub fn new(pool: DbPool) -> Self {
        Self { pool }
    }

    async fn select(
        &self,
        filter: &ProductFilter,
        page: PaginationOptions,
        typos: bool,
    ) -> Result<(Vec<ProductRow>, i64), sqlx::Error> {
        let mut transaction = self.pool.begin().await?;
        if typos {
            sqlx::query(TYPO_THRESHOLD)
                .execute(&mut *transaction)
                .await?;
        }
        let mut counted = QueryBuilder::new("SELECT count(*)");
        push_filter(&mut counted, filter, typos);
        let total: i64 = counted
            .build_query_scalar()
            .fetch_one(&mut *transaction)
            .await?;
        if total == 0 {
            return Ok((Vec::new(), 0));
        }

        let mut query = QueryBuilder::new("SELECT ");
        query.push(COLUMNS);
        push_filter(&mut query, filter, typos);
        query.push(" ORDER BY ");
        if !filter.words.is_empty() {
            let name = filter.words.join(" ");
            query
                .push("name = ")
                .push_bind(name.clone())
                .push(" DESC, starts_with(name, ")
                .push_bind(name.clone())
                .push(") DESC, similarity(name, ")
                .push_bind(name)
                .push(") DESC, ");
        }
        query
            .push("name, id LIMIT ")
            .push_bind(i64::from(page.limit))
            .push(" OFFSET ")
            .push_bind(i64::from(page.offset));
        let rows = query.build_query_as().fetch_all(&mut *transaction).await?;
        Ok((rows, total))
    }

    /// Stores one batch. A record changes nothing when a person corrected or hid its product.
    async fn store(&self, records: &[ImportRecord]) -> Result<ImportCount, sqlx::Error> {
        let mut transaction = self.pool.begin().await?;
        let references: Vec<&str> = records
            .iter()
            .filter_map(|record| record.origin.reference.as_deref())
            .collect();
        let sources: Vec<&str> = records
            .iter()
            .filter(|record| record.origin.reference.is_some())
            .map(|record| record.origin.source.as_str())
            .collect();
        let known: HashMap<(String, String), KnownRow> = sqlx::query_as::<_, KnownRow>(
            "SELECT id, source, source_reference, details, image_url, revision,
                    corrected_at IS NOT NULL OR hidden_at IS NOT NULL AS decided
             FROM products
             JOIN unnest($1::text[], $2::text[]) AS record (known_source, known_reference)
               ON source = known_source AND source_reference = known_reference
             FOR UPDATE OF products",
        )
        .bind(&sources)
        .bind(&references)
        .fetch_all(&mut *transaction)
        .await?
        .into_iter()
        .map(|row| ((row.source.clone(), row.source_reference.clone()), row))
        .collect();

        let mut stored = ImportCount::default();
        for record in records {
            let key = (
                record.origin.source.as_str().to_owned(),
                record.origin.reference.clone().unwrap_or_default(),
            );
            let Some(row) = known.get(&key) else {
                match insert_product(
                    &mut transaction,
                    &record.details,
                    &record.origin,
                    record.image_url.as_deref(),
                )
                .await?
                {
                    Some(_) => stored.added += 1,
                    None => stored.kept += 1,
                }
                continue;
            };
            if row.decided || (row.details.0 == record.details && row.image_url == record.image_url)
            {
                stored.kept += 1;
                continue;
            }
            let reason = format!("Updated from {}.", record.origin.source);
            replace_details(
                &mut transaction,
                row.id,
                row.revision,
                &record.details,
                &reason,
            )
            .await?;
            sqlx::query(
                "UPDATE products SET source_url = $2, source_updated_at = $3, image_url = $4
                 WHERE id = $1",
            )
            .bind(row.id)
            .bind(&record.origin.url)
            .bind(record.origin.updated_at.map(ToSqlx::to_sqlx))
            .bind(&record.image_url)
            .execute(&mut *transaction)
            .await?;
            stored.updated += 1;
        }
        transaction.commit().await?;
        Ok(stored)
    }
}

#[derive(FromRow)]
struct KnownRow {
    id: Uuid,
    source: String,
    source_reference: String,
    details: Json<Details>,
    image_url: Option<String>,
    revision: i32,
    decided: bool,
}

fn push_filter(query: &mut QueryBuilder<Postgres>, filter: &ProductFilter, typos: bool) {
    query.push(" FROM products WHERE hidden_at IS NULL");
    for word in &filter.words {
        // Words hold only letters and digits, so none is a pattern.
        if typos {
            query
                .push(" AND ")
                .push_bind(word.clone())
                .push(" <% search_text");
        } else {
            query
                .push(" AND search_text LIKE ")
                .push_bind(format!("%{word}%"));
        }
    }
    for (column, value) in [
        ("kind", filter.kind.map(|kind| kind.as_str())),
        ("category", filter.category.map(Category::as_str)),
        ("source", filter.source.map(Source::as_str)),
    ] {
        if let Some(value) = value {
            query
                .push(" AND ")
                .push(column)
                .push(" = ")
                .push_bind(value);
        }
    }
    if let Some(tests) = filter.tests {
        query.push(
            " AND EXISTS (SELECT 1 FROM reports \
              WHERE product_id = products.id AND retracted_at IS NULL \
              AND outdated_reason IS NULL AND kind = ",
        );
        query.push_bind(ReportKind::Test.as_str());
        if tests == TestFilter::Failed {
            query
                .push(" AND verdict = ")
                .push_bind(Verdict::Negative.as_str());
        }
        query.push(")");
    }
}

/// Adds a product. `None` when another one has its barcode or its record at the source.
pub(crate) async fn insert_product(
    connection: &mut PgConnection,
    details: &Details,
    origin: &Origin,
    image_url: Option<&str>,
) -> Result<Option<Uuid>, sqlx::Error> {
    sqlx::query_scalar(
        "INSERT INTO products (details, search_text, title_words, source, source_reference,
                               source_url, source_updated_at, image_url)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT DO NOTHING
         RETURNING id",
    )
    .bind(Json(details))
    .bind(details.search_text())
    .bind(title_words(details))
    .bind(origin.source.as_str())
    .bind(&origin.reference)
    .bind(&origin.url)
    .bind(origin.updated_at.map(ToSqlx::to_sqlx))
    .bind(image_url)
    .fetch_optional(connection)
    .await
}

/// Replaces the details of a locked product and keeps its old version. `false` when another
/// product has the barcode, which fails the transaction.
pub(crate) async fn replace_details(
    connection: &mut PgConnection,
    product: Uuid,
    revision: i32,
    details: &Details,
    reason: &str,
) -> Result<bool, sqlx::Error> {
    sqlx::query(
        "INSERT INTO product_revisions (product_id, revision, reason, details)
         SELECT id, revision, $3, details FROM products WHERE id = $1 AND revision = $2",
    )
    .bind(product)
    .bind(revision)
    .bind(reason)
    .execute(&mut *connection)
    .await?;
    let replaced = sqlx::query(
        "UPDATE products
         SET details = $2, search_text = $3, title_words = $4, revision = revision + 1, updated_at = now()
         WHERE id = $1",
    )
    .bind(product)
    .bind(Json(details))
    .bind(details.search_text())
    .bind(title_words(details))
    .execute(connection)
    .await;
    match replaced {
        Ok(_) => Ok(true),
        Err(error) if is_unique_violation(&error) => Ok(false),
        Err(error) => Err(error),
    }
}

fn title_words(details: &Details) -> Vec<String> {
    details.title_words().into_iter().collect()
}

fn products(rows: Vec<ProductRow>) -> DomainResult<Vec<Product>> {
    rows.into_iter().map(ProductRow::product).collect()
}

#[async_trait]
impl ProductRepository for SqlxProductRepository {
    async fn search(
        &self,
        filter: &ProductFilter,
        page: PaginationOptions,
    ) -> DomainResult<PaginatedResult<Product>> {
        let failed = failed("database.products.search.failed");
        let mut found = self.select(filter, page, false).await.map_err(&failed)?;
        if found.1 == 0 && !filter.words.is_empty() {
            found = self.select(filter, page, true).await.map_err(&failed)?;
        }
        let (rows, total) = found;
        Ok(PaginatedResult {
            items: products(rows)?,
            total: count(total),
        })
    }

    async fn get(&self, id: Uuid) -> DomainResult<Option<Product>> {
        Ok(self.list(&[id]).await?.pop())
    }

    async fn list(&self, ids: &[Uuid]) -> DomainResult<Vec<Product>> {
        let rows = QueryBuilder::new("SELECT ")
            .push(COLUMNS)
            .push(" FROM products WHERE hidden_at IS NULL AND id = ANY(")
            .push_bind(ids)
            .push(")")
            .build_query_as()
            .fetch_all(&self.pool)
            .await
            .map_err(failed("database.products.list.failed"))?;
        products(rows)
    }

    async fn find(&self, barcode: &Barcode) -> DomainResult<Option<Product>> {
        let row: Option<ProductRow> = QueryBuilder::new("SELECT ")
            .push(COLUMNS)
            .push(" FROM products WHERE hidden_at IS NULL AND barcode = ")
            .push_bind(barcode.as_str())
            .build_query_as()
            .fetch_optional(&self.pool)
            .await
            .map_err(failed("database.products.find.failed"))?;
        row.map(ProductRow::product).transpose()
    }

    async fn titled(&self, words: &BTreeSet<String>, limit: u32) -> DomainResult<Vec<Product>> {
        let words: Vec<&str> = words.iter().map(String::as_str).collect();
        // `&&` leaves out products without title words, which every title would contain.
        let rows = QueryBuilder::new("SELECT ")
            .push(COLUMNS)
            .push(" FROM products WHERE hidden_at IS NULL AND kind = ")
            .push_bind(Kind::Packaged.as_str())
            .push(" AND title_words && ")
            .push_bind(&words)
            .push(" AND title_words <@ ")
            .push_bind(&words)
            .push(" ORDER BY cardinality(title_words) DESC, name, id LIMIT ")
            .push_bind(i64::from(limit))
            .build_query_as()
            .fetch_all(&self.pool)
            .await
            .map_err(failed("database.products.titled.failed"))?;
        products(rows)
    }

    async fn categories(&self) -> DomainResult<Vec<(Category, u64)>> {
        let rows: Vec<(String, i64)> = sqlx::query_as(
            "SELECT category, count(*) FROM products WHERE hidden_at IS NULL
             GROUP BY category ORDER BY category",
        )
        .fetch_all(&self.pool)
        .await
        .map_err(failed("database.products.categories.failed"))?;
        rows.into_iter()
            .map(|(category, products)| {
                let category = category
                    .parse()
                    .map_err(failed("database.products.category.unknown"))?;
                Ok((category, count(products)))
            })
            .collect()
    }

    async fn revisions(&self, id: Uuid) -> DomainResult<Vec<Revision>> {
        let rows: Vec<(i32, Json<Details>, Timestamp, String)> = sqlx::query_as(
            "SELECT revision, details, replaced_at, reason FROM product_revisions
             WHERE product_id = $1 ORDER BY revision DESC LIMIT 100",
        )
        .bind(id)
        .fetch_all(&self.pool)
        .await
        .map_err(failed("database.products.revisions.failed"))?;
        Ok(rows
            .into_iter()
            .map(|(revision, details, replaced_at, reason)| Revision {
                revision,
                details: details.0,
                replaced_at: replaced_at.to_jiff(),
                reason,
            })
            .collect())
    }

    async fn hide(&self, id: Uuid, reason: &str) -> DomainResult<bool> {
        let hidden = sqlx::query(
            "UPDATE products SET hidden_at = now(), hidden_reason = $2
             WHERE id = $1 AND hidden_at IS NULL",
        )
        .bind(id)
        .bind(reason)
        .execute(&self.pool)
        .await
        .map_err(failed("database.products.hide.failed"))?;
        Ok(hidden.rows_affected() > 0)
    }

    async fn import(&self, records: &[ImportRecord]) -> DomainResult<ImportCount> {
        self.store(records)
            .await
            .map_err(failed("database.products.import.failed"))
    }

    async fn export(&self, last: Option<Uuid>, limit: u32) -> DomainResult<Vec<Product>> {
        let rows = QueryBuilder::new("SELECT ")
            .push(COLUMNS)
            .push(" FROM products WHERE hidden_at IS NULL AND id > ")
            .push_bind(last.unwrap_or_default())
            .push(" ORDER BY id LIMIT ")
            .push_bind(i64::from(limit))
            .build_query_as()
            .fetch_all(&self.pool)
            .await
            .map_err(failed("database.products.export.failed"))?;
        products(rows)
    }
}
