use jiff::Timestamp;
use jiff::civil::Date;
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::shared::codes::codes;
use crate::shared::text::{line, link, optional_line};
use crate::{DomainError, DomainResult};

codes! {
    ReportKind, "kind" {
        /// Somebody measured the product, for example a laboratory.
        Test = "test",
        /// News about the product, such as a recall or a changed recipe.
        News = "news",
    }
}

codes! {
    /// What the source concludes, not what Indifit thinks of the product.
    Verdict, "verdict" {
        /// A test the product passed, or good news.
        Positive = "positive",
        /// A test the product failed, or bad news.
        Negative = "negative",
        /// Some checks passed and others failed.
        Mixed = "mixed",
        /// The source gives facts without a conclusion.
        Neutral = "neutral",
    }
}

/// A report as somebody submits it.
#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
pub struct ReportDraft {
    pub product_id: Uuid,
    pub kind: ReportKind,
    pub verdict: Verdict,
    pub title: String,
    /// What the source says, in a few sentences.
    pub summary: String,
    /// Who published the report.
    pub publisher: String,
    /// Who tested the product. A test needs it.
    pub tested_by: Option<String>,
    /// The batch, pack size or variant that was tested.
    pub sample: Option<String>,
    /// The original report.
    pub url: String,
    pub published_on: Date,
}

impl ReportDraft {
    pub fn checked(self, today: Date) -> DomainResult<Self> {
        let tested_by = optional_line(self.tested_by.as_deref(), "testedBy", 200)?;
        if self.kind == ReportKind::Test && tested_by.is_none() {
            return Err(
                DomainError::validation("Say who tested the product.").with_field("testedBy")
            );
        }
        // One day of slack: the author's date can be ahead of the server's.
        if self.published_on > today.saturating_add(jiff::Span::new().days(1))
            || self.published_on.year() < 1950
        {
            return Err(
                DomainError::validation("Enter the day the report was published.")
                    .with_field("publishedOn"),
            );
        }
        Ok(Self {
            title: line(&self.title, "title", 200)?,
            summary: line(&self.summary, "summary", 2000)?,
            publisher: line(&self.publisher, "publisher", 200)?,
            tested_by,
            sample: optional_line(self.sample.as_deref(), "sample", 200)?,
            url: link(&self.url, "url")?.into(),
            ..self
        })
    }
}

/// A published report.
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Report {
    pub id: Uuid,
    pub draft: ReportDraft,
    pub created_at: Timestamp,
    /// Why the report no longer describes the product on sale, for example a new recipe. It stays
    /// visible but does not count in the summary.
    pub outdated: Option<String>,
}
