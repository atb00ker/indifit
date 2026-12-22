//! Maps domain types to the contracts and back.

use std::collections::HashMap;

use indifit_contracts as contracts;
use indifit_core::{
    Change, Details, DomainResult, EvidenceSummary, Kind, Listing, Match, Nutrition, Origin,
    Product, ProductEntry, ProductPage, Report, ReportDraft, Revision, Source, Submission, Tally,
    daily_shares, levels,
};
use uuid::Uuid;

pub fn nutrition(nutrition: &Nutrition) -> contracts::Nutrition {
    contracts::Nutrition {
        basis: nutrition.basis.to_string(),
        amounts: nutrition
            .amounts
            .iter()
            .map(|(nutrient, amount)| (nutrient.to_string(), *amount))
            .collect(),
    }
}

fn read_nutrition(body: contracts::Nutrition) -> DomainResult<Nutrition> {
    let amounts = body
        .amounts
        .into_iter()
        .map(|(nutrient, amount)| Ok((nutrient.parse()?, amount)))
        .collect::<DomainResult<_>>()?;
    Nutrition::new(body.basis.parse()?, amounts)
}

pub fn details(details: Details) -> contracts::ProductDetails {
    contracts::ProductDetails {
        kind: details.kind.to_string(),
        category: details.category.to_string(),
        name: details.name,
        brand: details.brand,
        quantity: details.quantity,
        barcode: details.barcode.map(|barcode| barcode.to_string()),
        description: details.description,
        aliases: details.aliases,
        ingredients: details.ingredients,
        allergens: details.allergens,
        nutrition: details.nutrition.as_ref().map(nutrition),
        serving: details.serving,
        photo_id: details.photo_id,
    }
}

fn read_details(body: contracts::ProductDetails) -> DomainResult<Details> {
    Ok(Details {
        kind: body.kind.parse()?,
        category: body.category.parse()?,
        name: body.name,
        brand: body.brand,
        quantity: body.quantity,
        barcode: body
            .barcode
            .filter(|barcode| !barcode.trim().is_empty())
            .map(|barcode| barcode.parse())
            .transpose()?,
        description: body.description,
        aliases: body.aliases,
        ingredients: body.ingredients,
        allergens: body.allergens,
        nutrition: body.nutrition.map(read_nutrition).transpose()?,
        serving: body.serving,
        photo_id: body.photo_id,
    })
}

fn tally(tally: Tally) -> contracts::Tally {
    contracts::Tally {
        positive: tally.positive,
        negative: tally.negative,
        mixed: tally.mixed,
        neutral: tally.neutral,
    }
}

fn evidence(summary: EvidenceSummary) -> contracts::Evidence {
    contracts::Evidence {
        standing: summary.standing.to_string(),
        tests: tally(summary.tests),
        news: tally(summary.news),
        outdated: summary.outdated,
    }
}

pub fn summary(entry: ProductEntry) -> contracts::ProductSummary {
    let Product {
        id,
        details,
        origin,
        image_url,
        ..
    } = entry.product;
    contracts::ProductSummary {
        id,
        kind: details.kind.to_string(),
        category: details.category.to_string(),
        name: details.name,
        brand: details.brand,
        quantity: details.quantity,
        barcode: details.barcode.map(|barcode| barcode.to_string()),
        photo_id: details.photo_id,
        image_url,
        nutrition: details.nutrition.as_ref().map(nutrition),
        source: origin.source.to_string(),
        evidence: evidence(entry.evidence),
    }
}

fn guidance(details: &Details) -> contracts::Guidance {
    let Some(nutrition) = &details.nutrition else {
        return contracts::Guidance {
            levels: Vec::new(),
            daily_shares: Vec::new(),
        };
    };
    // The thresholds are for packs. A fresh nut or date is not a warning.
    let levels = if details.kind == Kind::Packaged {
        levels(nutrition)
    } else {
        Vec::new()
    };
    contracts::Guidance {
        levels: levels
            .into_iter()
            .map(|graded| contracts::NutrientLevel {
                nutrient: graded.nutrient.to_string(),
                level: graded.level.to_string(),
            })
            .collect(),
        daily_shares: daily_shares(nutrition, details.serving)
            .into_iter()
            .map(|share| contracts::DailyShare {
                nutrient: share.nutrient.to_string(),
                reference: share.reference,
                percent: share.percent,
                serving_percent: share.serving_percent,
            })
            .collect(),
    }
}

pub fn report(report: Report) -> contracts::Report {
    let draft = report.draft;
    contracts::Report {
        id: report.id,
        kind: draft.kind.to_string(),
        verdict: draft.verdict.to_string(),
        title: draft.title,
        summary: draft.summary,
        publisher: draft.publisher,
        tested_by: draft.tested_by,
        sample: draft.sample,
        url: draft.url,
        published_on: draft.published_on,
        outdated: report.outdated,
    }
}

pub fn report_entry((entry, product): (Report, Product)) -> contracts::ReportEntry {
    contracts::ReportEntry {
        report: report(entry),
        product_id: product.id,
        product_name: product.details.name,
        product_brand: product.details.brand,
    }
}

pub fn origin(origin: Origin) -> contracts::RecordOrigin {
    contracts::RecordOrigin {
        source: origin.source.to_string(),
        reference: origin.reference,
        url: origin.url,
        updated_at: origin.updated_at,
    }
}

/// The credit each license asks for. Keep `docs/data-sources.md` in step.
pub fn source(source: Source) -> contracts::DataSource {
    let (name, url, license, license_url, credit) = match source {
        Source::Usda => (
            "USDA FoodData Central, SR Legacy",
            Some("https://fdc.nal.usda.gov/"),
            "CC0 1.0",
            "https://creativecommons.org/publicdomain/zero/1.0/",
            "U.S. Department of Agriculture, Agricultural Research Service. \
             FoodData Central, 2019. fdc.nal.usda.gov.",
        ),
        Source::OpenFoodFacts => (
            "Open Food Facts",
            Some("https://world.openfoodfacts.org/"),
            "ODbL 1.0",
            "https://opendatacommons.org/licenses/odbl/1-0/",
            "Contains information from Open Food Facts, made available under the \
             Open Database License. Photos are under CC BY-SA.",
        ),
        Source::Community => (
            "Indifit contributors",
            None,
            "ODbL 1.0",
            "https://opendatacommons.org/licenses/odbl/1-0/",
            "Added by Indifit contributors, made available under the Open Database \
             License. Photos are under CC BY-SA 4.0.",
        ),
    };
    contracts::DataSource {
        source: source.to_string(),
        name: name.to_owned(),
        url: url.map(str::to_owned),
        license: license.to_owned(),
        license_url: license_url.to_owned(),
        credit: credit.to_owned(),
    }
}

pub fn page(page: ProductPage) -> contracts::ProductResponse {
    let product = page.product;
    contracts::ProductResponse {
        id: product.id,
        revision: product.revision,
        guidance: guidance(&product.details),
        details: details(product.details),
        origin: origin(product.origin),
        image_url: product.image_url,
        evidence: evidence(page.evidence),
        reports: page.reports.into_iter().map(report).collect(),
        listings: page
            .listings
            .into_iter()
            .map(|linked| contracts::Listing {
                id: linked.id,
                retailer: linked.listing.retailer.to_string(),
                url: linked.listing.url,
            })
            .collect(),
        updated_at: product.updated_at,
        corrected_at: product.corrected_at,
    }
}

pub fn revision(revision: Revision) -> contracts::ProductRevision {
    contracts::ProductRevision {
        revision: revision.revision,
        details: details(revision.details),
        replaced_at: revision.replaced_at,
        reason: revision.reason,
    }
}

pub fn matched(found: Match) -> contracts::MatchResponse {
    contracts::MatchResponse {
        confidence: found.confidence.to_string(),
        retailer: found.listing.retailer.to_string(),
        url: found.listing.url,
        products: found.products.into_iter().map(summary).collect(),
    }
}

pub fn read_change(body: contracts::Change) -> DomainResult<Change> {
    Ok(match body {
        contracts::Change::Product { details } => Change::Product {
            details: read_details(details)?,
        },
        contracts::Change::Correction {
            product_id,
            revision,
            details,
            reason,
        } => Change::Correction {
            product_id,
            revision,
            details: read_details(details)?,
            reason,
        },
        contracts::Change::Report { report } => Change::Report {
            report: ReportDraft {
                product_id: report.product_id,
                kind: report.kind.parse()?,
                verdict: report.verdict.parse()?,
                title: report.title,
                summary: report.summary,
                publisher: report.publisher,
                tested_by: report.tested_by,
                sample: report.sample,
                url: report.url,
                published_on: report.published_on,
            },
        },
        contracts::Change::Listing { product_id, url } => Change::Listing {
            product_id,
            listing: Listing::parse(&url)?,
        },
        contracts::Change::Problem {
            product_id,
            message,
        } => Change::Problem {
            product_id,
            message,
        },
    })
}

fn change(change: Change) -> contracts::Change {
    match change {
        Change::Product { details: added } => contracts::Change::Product {
            details: details(added),
        },
        Change::Correction {
            product_id,
            revision,
            details: corrected,
            reason,
        } => contracts::Change::Correction {
            product_id,
            revision,
            details: details(corrected),
            reason,
        },
        Change::Report { report } => contracts::Change::Report {
            report: contracts::ReportDraft {
                product_id: report.product_id,
                kind: report.kind.to_string(),
                verdict: report.verdict.to_string(),
                title: report.title,
                summary: report.summary,
                publisher: report.publisher,
                tested_by: report.tested_by,
                sample: report.sample,
                url: report.url,
                published_on: report.published_on,
            },
        },
        Change::Listing {
            product_id,
            listing,
        } => contracts::Change::Listing {
            product_id,
            url: listing.url,
        },
        Change::Problem {
            product_id,
            message,
        } => contracts::Change::Problem {
            product_id,
            message,
        },
    }
}

pub fn submission(
    submission: Submission,
    names: &HashMap<Uuid, String>,
    products: &HashMap<Uuid, String>,
) -> contracts::Submission {
    let product = submission.change.product_id();
    contracts::Submission {
        product_name: product.and_then(|id| products.get(&id).cloned()),
        id: submission.id,
        author: submission.author_id.map(|id| person(id, names)),
        change: change(submission.change),
        status: submission.status.to_string(),
        product_id: submission.product_id,
        note: submission.note,
        automatic: submission.automatic,
        created_at: submission.created_at,
        decided_at: submission.decided_at,
    }
}

pub fn person(id: Uuid, names: &HashMap<Uuid, String>) -> contracts::Person {
    contracts::Person {
        id,
        name: names.get(&id).cloned().unwrap_or_default(),
    }
}
