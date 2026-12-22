//! The repositories against Postgres. Every test gets its own database.

use indifit_core::{
    Approval, Basis, Category, Change, ContributorRepository, Details, ImportCount, ImportRecord,
    Kind, Listing, ListingRepository, Nutrient, Nutrition, Origin, PaginationOptions,
    PhotoRepository, Product, ProductFilter, ProductRepository, Publication, ReportDraft,
    ReportFilter, ReportKind, ReportRepository, Source, Status, SubmissionFilter,
    SubmissionRepository, TestFilter, Verdict,
};
use jiff::Timestamp;
use sqlx::PgPool;
use uuid::Uuid;

use crate::operations::migrate;
use crate::{
    SqlxContributorRepository, SqlxListingRepository, SqlxPhotoRepository, SqlxProductRepository,
    SqlxReportRepository, SqlxSubmissionRepository,
};

const PAGE: PaginationOptions = PaginationOptions {
    limit: 10,
    offset: 0,
};

struct Stores {
    pool: PgPool,
    products: SqlxProductRepository,
    reports: SqlxReportRepository,
    listings: SqlxListingRepository,
    submissions: SqlxSubmissionRepository,
    contributors: SqlxContributorRepository,
    photos: SqlxPhotoRepository,
    author: Uuid,
    reviewer: Uuid,
}

impl Stores {
    async fn new(pool: PgPool) -> Self {
        migrate::prepare(&pool, true).await.expect("migrated");
        let author = account(&pool, "author").await;
        let reviewer = account(&pool, "reviewer").await;
        Self {
            products: SqlxProductRepository::new(pool.clone()),
            reports: SqlxReportRepository::new(pool.clone()),
            listings: SqlxListingRepository::new(pool.clone()),
            submissions: SqlxSubmissionRepository::new(pool.clone()),
            contributors: SqlxContributorRepository::new(pool.clone()),
            photos: SqlxPhotoRepository::new(pool.clone()),
            pool,
            author,
            reviewer,
        }
    }

    /// Submits and approves a change.
    async fn publish(&self, change: &Change) -> Publication {
        let submission = self
            .submissions
            .create(self.author, change)
            .await
            .expect("created");
        self.submissions
            .publish(&submission, Approval::Reviewer(self.reviewer), None)
            .await
            .expect("decided")
    }

    async fn add(&self, details: Details) -> Product {
        let Publication::Published(id) = self.publish(&Change::Product { details }).await else {
            panic!("the product is new");
        };
        self.products.get(id).await.expect("read").expect("added")
    }

    async fn names(&self, words: &[&str]) -> Vec<String> {
        let filter = ProductFilter {
            words: words.iter().map(|word| (*word).to_owned()).collect(),
            ..ProductFilter::default()
        };
        let found = self.products.search(&filter, PAGE).await.expect("searched");
        assert_eq!(found.total, found.items.len() as u64);
        found
            .items
            .into_iter()
            .map(|product| product.details.name)
            .collect()
    }
}

async fn account(pool: &PgPool, username: &str) -> Uuid {
    sqlx::query_scalar(
        "INSERT INTO auth.users (created_at, updated_at, id, username, display_name, role)
         VALUES (now(), now(), gen_random_uuid(), $1, 'sealed-name', 'user') RETURNING id",
    )
    .bind(username)
    .fetch_one(pool)
    .await
    .expect("registered")
}

fn details(name: &str) -> Details {
    Details {
        kind: Kind::Packaged,
        category: Category::Noodles,
        name: name.to_owned(),
        brand: Some("Example".to_owned()),
        quantity: None,
        barcode: None,
        description: None,
        aliases: Vec::new(),
        ingredients: None,
        allergens: Vec::new(),
        nutrition: Some(
            Nutrition::new(Basis::Gram, [(Nutrient::Fat, 15.7)].into()).expect("valid"),
        ),
        serving: None,
        photo_id: None,
    }
}

fn record(name: &str, reference: &str, barcode: Option<&str>) -> ImportRecord {
    ImportRecord {
        details: Details {
            barcode: barcode.map(|code| code.parse().expect("valid")),
            ..details(name)
        },
        origin: Origin {
            source: Source::OpenFoodFacts,
            reference: Some(reference.to_owned()),
            url: Some("https://world.openfoodfacts.org/product/1".to_owned()),
            updated_at: Some(Timestamp::from_second(1_700_000_000).expect("valid")),
        },
        image_url: None,
    }
}

fn report(product_id: Uuid) -> ReportDraft {
    ReportDraft {
        product_id,
        kind: ReportKind::Test,
        verdict: Verdict::Negative,
        title: "Lead above the limit".to_owned(),
        summary: "The laboratory found lead.".to_owned(),
        publisher: "Example Lab".to_owned(),
        tested_by: Some("Example Lab".to_owned()),
        sample: None,
        url: "https://lab.example.com/report".to_owned(),
        published_on: jiff::civil::date(2026, 5, 1),
    }
}

#[sqlx::test(migrations = false)]
#[ignore = "requires Postgres; see the local checks in CLAUDE.md"]
async fn searches_names_aliases_and_typing_errors(pool: PgPool) {
    let stores = Stores::new(pool).await;
    for (name, alias) in [
        ("Mango", "aam"),
        ("Mango Pickle", "achar"),
        ("Maggi Noodles", ""),
    ] {
        stores
            .add(Details {
                aliases: vec![alias.to_owned()],
                ..details(name)
            })
            .await;
    }
    assert_eq!(stores.names(&["mango"]).await, ["Mango", "Mango Pickle"]);
    assert_eq!(stores.names(&["aam"]).await, ["Mango"]);
    assert_eq!(stores.names(&["pickle", "mango"]).await, ["Mango Pickle"]);
    assert_eq!(stores.names(&["magi"]).await, ["Maggi Noodles"]);
    assert_eq!(stores.names(&["mangoo"]).await, ["Mango", "Mango Pickle"]);
    assert_eq!(stores.names(&["toothpaste"]).await, Vec::<String>::new());
    assert_eq!(stores.names(&[]).await.len(), 3);

    let filter = ProductFilter {
        category: Some(Category::Fruits),
        ..ProductFilter::default()
    };
    let found = stores
        .products
        .search(&filter, PAGE)
        .await
        .expect("searched");
    assert_eq!(found.total, 0);
    assert_eq!(
        stores.products.categories().await.expect("counted"),
        [(Category::Noodles, 3)]
    );
}

#[sqlx::test(migrations = false)]
#[ignore = "requires Postgres; see the local checks in CLAUDE.md"]
async fn finds_the_products_a_title_names(pool: PgPool) {
    let stores = Stores::new(pool).await;
    for name in ["Noodles", "Masala Noodles", "Masala Oats", "\u{2615}"] {
        stores.add(details(name)).await;
    }
    let titled = async |title: &str, limit| -> Vec<String> {
        let words = title.split(' ').map(str::to_owned).collect();
        let found = stores.products.titled(&words, limit).await.expect("read");
        found
            .into_iter()
            .map(|product| product.details.name)
            .collect()
    };
    let title = "buy example 2 minute masala noodles 70 g";
    assert_eq!(titled(title, 5).await, ["Masala Noodles", "Noodles"]);
    assert_eq!(titled(title, 1).await, ["Masala Noodles"]);
    assert_eq!(titled("masala noodles", 5).await, Vec::<String>::new());
}

#[sqlx::test(migrations = false)]
#[ignore = "requires Postgres; see the local checks in CLAUDE.md"]
async fn imports_refresh_records_but_not_corrections(pool: PgPool) {
    let stores = Stores::new(pool).await;
    let first = [
        record("Oats", "1", Some("8901058000290")),
        record("Tea", "2", None),
        record("Oats again", "3", Some("8901058000290")),
    ];
    let counted = |added, updated, kept| ImportCount {
        added,
        updated,
        kept,
    };
    let import =
        async |records: &[ImportRecord]| stores.products.import(records).await.expect("imported");
    assert_eq!(import(&first).await, counted(2, 0, 1));
    assert_eq!(import(&first).await, counted(0, 0, 3));

    let barcode = "8901058000290".parse().expect("valid");
    let oats = stores
        .products
        .find(&barcode)
        .await
        .expect("read")
        .expect("imported");
    assert_eq!(oats.details, first[0].details);
    assert_eq!(oats.origin, first[0].origin);

    let renamed = [record("Rolled Oats", "1", Some("8901058000290"))];
    assert_eq!(import(&renamed).await, counted(0, 1, 0));
    let revisions = stores.products.revisions(oats.id).await.expect("read");
    assert_eq!(revisions.len(), 1);
    assert_eq!(revisions[0].details.name, "Oats");

    let correction = Change::Correction {
        product_id: oats.id,
        revision: 2,
        details: record("Masala Oats", "1", Some("8901058000290")).details,
        reason: "The pack".to_owned(),
    };
    assert_eq!(
        stores.publish(&correction).await,
        Publication::Published(oats.id)
    );
    assert_eq!(import(&first).await, counted(0, 0, 3));
    let corrected = stores
        .products
        .get(oats.id)
        .await
        .expect("read")
        .expect("there");
    assert_eq!(corrected.details.name, "Masala Oats");
    assert_eq!(corrected.revision, 3);
    assert!(corrected.corrected_at.is_some());
}

#[sqlx::test(migrations = false)]
#[ignore = "requires Postgres; see the local checks in CLAUDE.md"]
async fn hidden_products_stay_away(pool: PgPool) {
    let stores = Stores::new(pool).await;
    let records = [record("Oats", "1", Some("8901058000290"))];
    stores.products.import(&records).await.expect("imported");
    let barcode = "8901058000290".parse().expect("valid");
    let found = stores.products.find(&barcode).await.expect("read");
    let id = found.expect("imported").id;
    stores.publish(&Change::Report { report: report(id) }).await;

    assert!(
        stores
            .products
            .hide(id, "Not a food")
            .await
            .expect("hidden")
    );
    assert!(!stores.products.hide(id, "Again").await.expect("answered"));
    assert_eq!(stores.products.get(id).await.expect("read"), None);
    assert_eq!(stores.names(&["oats"]).await, Vec::<String>::new());
    let latest = stores.reports.latest(ReportFilter::default(), PAGE).await;
    assert_eq!(latest.expect("read").total, 0);
    let again = stores.products.import(&records).await.expect("imported");
    assert_eq!(again.kept, 1);
    assert_eq!(
        stores.publish(&Change::Report { report: report(id) }).await,
        Publication::ProductMissing
    );
    let replacement = stores.add(records[0].details.clone()).await;
    assert_ne!(replacement.id, id);
}

#[sqlx::test(migrations = false)]
#[ignore = "requires Postgres; see the local checks in CLAUDE.md"]
async fn publishes_a_submission_once(pool: PgPool) {
    let stores = Stores::new(pool).await;
    let change = Change::Product {
        details: details("Oats"),
    };
    let submission = stores
        .submissions
        .create(stores.author, &change)
        .await
        .expect("created");
    assert_eq!(submission.status, Status::Pending);
    assert_eq!(submission.change, change);
    let approval = Approval::Reviewer(stores.reviewer);
    let (left, right) = tokio::join!(
        stores
            .submissions
            .publish(&submission, approval, Some("Thanks")),
        stores.submissions.publish(&submission, approval, None),
    );
    let results = [left.expect("decided"), right.expect("decided")];
    let closed = results
        .iter()
        .filter(|result| **result == Publication::Closed);
    assert_eq!(closed.count(), 1);
    assert_eq!(stores.names(&["oats"]).await, ["Oats"]);

    let decided = stores.submissions.get(submission.id).await.expect("read");
    let decided = decided.expect("kept");
    assert_eq!(decided.status, Status::Approved);
    assert!(decided.product_id.is_some() && !decided.automatic);
    let withdrawn = stores.submissions.withdraw(submission.id, stores.author);
    assert!(!withdrawn.await.expect("answered"));
}

#[sqlx::test(migrations = false)]
#[ignore = "requires Postgres; see the local checks in CLAUDE.md"]
async fn a_refused_change_leaves_nothing_behind(pool: PgPool) {
    let stores = Stores::new(pool).await;
    let barcode = Some("8901058000290".parse().expect("valid"));
    let oats = stores
        .add(Details {
            barcode: barcode.clone(),
            ..details("Oats")
        })
        .await;
    let tea = stores.add(details("Tea")).await;
    let twin = Details {
        barcode,
        ..details("Twin")
    };
    let correct = |revision, details: &Details| Change::Correction {
        product_id: tea.id,
        revision,
        details: details.clone(),
        reason: "The pack".to_owned(),
    };
    for (change, expected) in [
        (
            Change::Product {
                details: twin.clone(),
            },
            Publication::BarcodeTaken,
        ),
        (correct(1, &twin), Publication::BarcodeTaken),
        (correct(7, &details("Green Tea")), Publication::Outdated),
    ] {
        assert_eq!(stores.publish(&change).await, expected);
    }
    let unchanged = stores.products.get(tea.id).await.expect("read");
    assert_eq!(unchanged, Some(tea.clone()));
    let revisions = stores.products.revisions(tea.id).await.expect("read");
    assert!(revisions.is_empty());
    let pending = SubmissionFilter {
        author_id: None,
        status: Some(Status::Pending),
    };
    let queue = stores.submissions.list(pending, PAGE).await.expect("read");
    assert_eq!(queue.total, 3);

    let listing = Listing::parse("https://blinkit.com/prn/oats/prid/12").expect("valid");
    let link = |product_id| Change::Listing {
        product_id,
        listing: listing.clone(),
    };
    assert_eq!(
        stores.publish(&link(oats.id)).await,
        Publication::Published(oats.id)
    );
    assert_eq!(stores.publish(&link(tea.id)).await, Publication::Repeated);
    let found = stores.listings.find(&listing).await.expect("read");
    assert_eq!(found, Some(oats.id));
    let linked = stores.listings.list(oats.id).await.expect("read");
    assert_eq!(linked[0].listing, listing);
    assert!(stores.listings.delete(linked[0].id).await.expect("deleted"));
}

#[sqlx::test(migrations = false)]
#[ignore = "requires Postgres; see the local checks in CLAUDE.md"]
async fn keeps_outdated_reports_and_removes_retracted_ones(pool: PgPool) {
    let stores = Stores::new(pool).await;
    let oats = stores.add(details("Oats")).await;
    let change = Change::Report {
        report: report(oats.id),
    };
    assert_eq!(
        stores.publish(&change).await,
        Publication::Published(oats.id)
    );
    assert_eq!(stores.publish(&change).await, Publication::Repeated);

    let filter = ReportFilter {
        kind: Some(ReportKind::Test),
        verdict: Some(Verdict::Negative),
    };
    let found = async |tests| {
        let filter = ProductFilter {
            tests: Some(tests),
            ..ProductFilter::default()
        };
        let found = stores.products.search(&filter, PAGE).await.expect("read");
        found.total
    };
    assert_eq!(found(TestFilter::Any).await, 1);
    assert_eq!(found(TestFilter::Failed).await, 1);
    let latest = stores.reports.latest(filter, PAGE).await.expect("read");
    assert_eq!(latest.total, 1);
    let id = latest.items[0].id;
    assert_eq!(latest.items[0].draft, report(oats.id));
    let other = ReportFilter {
        kind: Some(ReportKind::News),
        verdict: None,
    };
    assert_eq!(
        stores
            .reports
            .latest(other, PAGE)
            .await
            .expect("read")
            .total,
        0
    );

    let reason = Some("New recipe");
    assert!(stores.reports.outdate(id, reason).await.expect("changed"));
    let reports = stores.reports.list(&[oats.id]).await.expect("read");
    assert_eq!(reports[0].outdated.as_deref(), reason);
    assert_eq!(found(TestFilter::Any).await, 0);

    assert!(stores.reports.retract(id, "Forged").await.expect("changed"));
    assert!(!stores.reports.outdate(id, None).await.expect("answered"));
    assert!(
        stores
            .reports
            .list(&[oats.id])
            .await
            .expect("read")
            .is_empty()
    );
}

#[sqlx::test(migrations = false)]
#[ignore = "requires Postgres; see the local checks in CLAUDE.md"]
async fn counts_the_history_of_contributors(pool: PgPool) {
    let stores = Stores::new(pool).await;
    stores.add(details("Oats")).await;
    let change = Change::Product {
        details: details("Tea"),
    };
    let rejected = stores.submissions.create(stores.author, &change).await;
    let id = rejected.expect("created").id;
    let reject = async || {
        let rejected = stores.submissions.reject(id, stores.reviewer, "Twice");
        rejected.await.expect("answered")
    };
    assert!(reject().await);
    assert!(!reject().await);
    let submitted = stores.submissions.count(stores.author).await;
    assert_eq!(submitted.expect("counted"), 2);

    let trust = async |user, trusted| {
        let changed = stores.contributors.trust(user, trusted, stores.reviewer);
        changed.await.expect("changed")
    };
    assert!(trust(stores.author, true).await);
    assert!(!trust(Uuid::nil(), true).await);
    let trusted = stores.contributors.is_trusted(stores.author).await;
    assert!(trusted.expect("read"));
    let people = stores.contributors.list(PAGE).await.expect("read");
    assert_eq!(people.total, 1);
    let author = people.items[0];
    assert_eq!(
        (author.approved, author.rejected, author.pending),
        (1, 1, 0)
    );
    assert!(author.trusted);
    assert!(trust(stores.author, false).await);

    sqlx::query("DELETE FROM auth.users WHERE id = $1")
        .bind(stores.author)
        .execute(&stores.pool)
        .await
        .expect("deleted");
    let kept = stores.submissions.get(id).await.expect("read");
    assert_eq!(kept.expect("kept").author_id, None);
}

#[sqlx::test(migrations = false)]
#[ignore = "requires Postgres; see the local checks in CLAUDE.md"]
async fn photos_are_public_only_on_a_product(pool: PgPool) {
    let stores = Stores::new(pool).await;
    let save = async |content: &[u8]| {
        let saved = stores.photos.save(stores.author, content).await;
        saved.expect("saved")
    };
    let (used, waiting, unused) = (save(b"a").await, save(b"b").await, save(b"c").await);
    let photographed = |photo| Details {
        photo_id: Some(photo),
        ..details("Oats")
    };
    let oats = stores.add(photographed(used)).await;
    let change = Change::Product {
        details: photographed(waiting),
    };
    let pending = stores.submissions.create(stores.author, &change).await;
    pending.expect("created");

    let published = async |photo| stores.photos.published(photo).await.expect("read");
    assert_eq!(published(used).await.as_deref(), Some(b"a".as_slice()));
    assert_eq!(published(waiting).await, None);
    assert!(
        stores
            .photos
            .is_owner(waiting, stores.author)
            .await
            .expect("read")
    );
    assert_eq!(
        stores.photos.count(stores.author).await.expect("counted"),
        3
    );

    assert_eq!(stores.photos.clean().await.expect("cleaned"), 0);
    sqlx::query("UPDATE photos SET created_at = now() - interval '2 days'")
        .execute(&stores.pool)
        .await
        .expect("aged");
    assert_eq!(stores.photos.clean().await.expect("cleaned"), 1);
    assert_eq!(stores.photos.get(unused).await.expect("read"), None);
    assert!(stores.photos.get(waiting).await.expect("read").is_some());

    stores
        .products
        .hide(oats.id, "Wrong")
        .await
        .expect("hidden");
    assert_eq!(published(used).await, None);
}

#[sqlx::test(migrations = false)]
#[ignore = "requires Postgres; see the local checks in CLAUDE.md"]
async fn the_baseline_can_be_reverted(pool: PgPool) {
    migrate::prepare(&pool, true).await.expect("migrated");
    let revert = include_str!("../../migrations/20261222130000_baseline.down.sql");
    sqlx::raw_sql(revert)
        .execute(&pool)
        .await
        .expect("reverted");
    let left: i64 = sqlx::query_scalar(
        "SELECT count(*) FROM pg_tables
         WHERE schemaname = 'public' AND tablename <> '_sqlx_migrations'",
    )
    .fetch_one(&pool)
    .await
    .expect("counted");
    assert_eq!(left, 0);
}
