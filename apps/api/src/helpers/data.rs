//! The server's data commands: `import` fills the catalog from open data, `export` writes it out.

use std::fs::File;
use std::io::Write;
use std::path::Path;

use indifit_contracts::{ProductDetails, RecordOrigin};
use indifit_core::{BoxError, DomainResult, ImportCount, ImportRecord, ProductRepository};
use indifit_database::operations::{migrate, start};
use indifit_database::{DbConfig, Env, SqlxProductRepository, create_pool};
use indifit_datasets::{OpenFoodFacts, fresh_foods};
use serde::Serialize;
use uuid::Uuid;

use crate::helpers::mapping;

const BATCH: usize = 500;

/// One line of the export.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ExportedProduct {
    id: Uuid,
    details: ProductDetails,
    origin: RecordOrigin,
}

/// Opens the configured database for a command. The schema must be there already.
async fn open() -> Result<SqlxProductRepository, BoxError> {
    let env = Env::load();
    start(&env)?;
    let pool = create_pool(&DbConfig::parse(&env)?);
    migrate::prepare(&pool, false).await?;
    Ok(SqlxProductRepository::new(pool))
}

pub async fn import_fresh_foods() -> Result<(), BoxError> {
    let products = open().await?;
    let records = fresh_foods()?;
    let count = import(&products, records.into_iter().map(Ok)).await?;
    report("usda", count, 0);
    Ok(())
}

/// Imports the products sold in India from Open Food Facts' CSV export at `path`.
pub async fn import_open_food_facts(path: &Path) -> Result<(), BoxError> {
    let mut records = OpenFoodFacts::new(File::open(path)?)?;
    let products = open().await?;
    let count = import(&products, records.by_ref()).await?;
    report("open-food-facts", count, records.skipped());
    Ok(())
}

fn report(source: &str, count: ImportCount, skipped: u64) {
    tracing::info!(
        source,
        added = count.added,
        updated = count.updated,
        kept = count.kept,
        skipped,
        "api.import.completed"
    );
}

async fn import(
    products: &impl ProductRepository,
    records: impl Iterator<Item = DomainResult<ImportRecord>>,
) -> DomainResult<ImportCount> {
    let mut total = ImportCount::default();
    let mut records = records.peekable();
    while records.peek().is_some() {
        let batch: Vec<ImportRecord> = records.by_ref().take(BATCH).collect::<DomainResult<_>>()?;
        let count = products.import(&batch).await?;
        total.added += count.added;
        total.updated += count.updated;
        total.kept += count.kept;
    }
    Ok(total)
}

/// Writes every public product as one JSON object per line.
pub async fn export(output: &mut impl Write) -> Result<(), BoxError> {
    write(&open().await?, output).await
}

async fn write(products: &impl ProductRepository, output: &mut impl Write) -> Result<(), BoxError> {
    let mut last = None;
    loop {
        let page = products.export(last, 500).await?;
        let Some(end) = page.last() else {
            break;
        };
        last = Some(end.id);
        for product in page {
            let line = ExportedProduct {
                id: product.id,
                origin: mapping::origin(product.origin),
                details: mapping::details(product.details),
            };
            serde_json::to_writer(&mut *output, &line)?;
            output.write_all(b"\n")?;
        }
    }
    output.flush()?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use indifit_database::DbPool;

    use super::*;

    #[sqlx::test(migrations = false)]
    #[ignore = "requires Postgres; see the local checks in CLAUDE.md"]
    async fn exports_what_it_imported(pool: DbPool) {
        migrate::prepare(&pool, true).await.expect("migrated");
        let products = SqlxProductRepository::new(pool);
        let records = fresh_foods().expect("readable");
        let expected = records.len();
        for (added, kept) in [(expected, 0), (0, expected)] {
            let count = import(&products, records.clone().into_iter().map(Ok))
                .await
                .expect("imported");
            assert_eq!((count.added, count.kept), (added as u64, kept as u64));
        }

        let mut output = Vec::new();
        write(&products, &mut output).await.expect("written");
        let lines: Vec<serde_json::Value> = String::from_utf8(output)
            .expect("text")
            .lines()
            .map(|line| serde_json::from_str(line).expect("JSON"))
            .collect();
        assert_eq!(lines.len(), expected);
        assert!(lines.iter().all(|line| line["origin"]["source"] == "usda"));
    }
}
