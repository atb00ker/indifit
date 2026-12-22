use std::sync::Arc;

use jiff::Timestamp;
use jiff::tz::TimeZone;
use uuid::Uuid;

use crate::domains::catalog::entities::product::Details;
use crate::domains::catalog::repositories::ProductRepository;
use crate::domains::catalog::services::catalog_service::checked_page;
use crate::domains::contributions::entities::actor::{Actor, Role};
use crate::domains::contributions::entities::submission::{
    Change, Contributor, Status, Submission,
};
use crate::domains::contributions::repositories::{
    Approval, ContributorRepository, PhotoRepository, Publication, SubmissionFilter,
    SubmissionRepository,
};
use crate::domains::evidence::repositories::ReportRepository;
use crate::domains::listings::entities::listing::Listing;
use crate::domains::listings::repositories::ListingRepository;
use crate::shared::text::{line, optional_line};
use crate::{DomainError, DomainResult, PaginatedResult, PaginationOptions};

/// Submissions one person may make in 24 hours, before and after they are trusted.
const DAILY_SUBMISSIONS: u64 = 50;
const DAILY_TRUSTED: u64 = 500;
const REASON_LENGTH: usize = 1000;

/// The stores a contribution touches.
#[derive(Clone)]
pub struct ContributionStores {
    pub submissions: Arc<dyn SubmissionRepository>,
    pub contributors: Arc<dyn ContributorRepository>,
    pub photos: Arc<dyn PhotoRepository>,
    pub products: Arc<dyn ProductRepository>,
    pub reports: Arc<dyn ReportRepository>,
    pub listings: Arc<dyn ListingRepository>,
}

/// Takes in changes, has them reviewed and publishes them.
pub struct ContributionService {
    stores: ContributionStores,
}

impl ContributionService {
    pub fn new(stores: ContributionStores) -> Self {
        Self { stores }
    }

    /// Queues a change for review. A trusted contributor's or moderator's change is published at
    /// once, except a problem, which always needs a person to look.
    pub async fn submit(&self, actor: Actor, change: Change) -> DomainResult<Submission> {
        let trusted = actor.role >= Role::Moderator
            || self.stores.contributors.is_trusted(actor.user_id).await?;
        let limit = if trusted {
            DAILY_TRUSTED
        } else {
            DAILY_SUBMISSIONS
        };
        if self.stores.submissions.count(actor.user_id).await? >= limit {
            return Err(DomainError::business_rule(
                format!("You can submit {limit} changes a day. Try again tomorrow."),
                "TOO_MANY_SUBMISSIONS",
            ));
        }
        let change = self.checked(actor, change).await?;
        let submission = self
            .stores
            .submissions
            .create(actor.user_id, &change)
            .await?;
        if !trusted || matches!(change, Change::Problem { .. }) {
            return Ok(submission);
        }
        match self.publish(&submission, Approval::Automatic, None).await {
            Ok(published) => Ok(published),
            Err(error) => {
                // The author gets the reason now, so nothing is left to review.
                self.stores
                    .submissions
                    .withdraw(submission.id, actor.user_id)
                    .await?;
                Err(error)
            }
        }
    }

    pub async fn mine(
        &self,
        actor: Actor,
        page: PaginationOptions,
    ) -> DomainResult<PaginatedResult<Submission>> {
        let filter = SubmissionFilter {
            author_id: Some(actor.user_id),
            status: None,
        };
        self.stores
            .submissions
            .list(filter, checked_page(page)?)
            .await
    }

    /// One submission, for its author and moderators.
    pub async fn get(&self, actor: Actor, id: Uuid) -> DomainResult<Submission> {
        self.stores
            .submissions
            .get(id)
            .await?
            .filter(|submission| {
                actor.role >= Role::Moderator || submission.author_id == Some(actor.user_id)
            })
            .ok_or_else(|| missing(id))
    }

    pub async fn withdraw(&self, actor: Actor, id: Uuid) -> DomainResult<()> {
        self.get(actor, id).await?;
        if self.stores.submissions.withdraw(id, actor.user_id).await? {
            Ok(())
        } else {
            Err(closed())
        }
    }

    pub async fn queue(
        &self,
        actor: Actor,
        status: Status,
        page: PaginationOptions,
    ) -> DomainResult<PaginatedResult<Submission>> {
        actor.require(Role::Moderator)?;
        let filter = SubmissionFilter {
            author_id: None,
            status: Some(status),
        };
        self.stores
            .submissions
            .list(filter, checked_page(page)?)
            .await
    }

    pub async fn approve(
        &self,
        actor: Actor,
        id: Uuid,
        note: Option<&str>,
    ) -> DomainResult<Submission> {
        actor.require(Role::Moderator)?;
        let note = optional_line(note, "note", REASON_LENGTH)?;
        let submission = self.get(actor, id).await?;
        self.publish(
            &submission,
            Approval::Reviewer(actor.user_id),
            note.as_deref(),
        )
        .await
    }

    /// The author sees the note, so it has to say why.
    pub async fn reject(&self, actor: Actor, id: Uuid, note: &str) -> DomainResult<Submission> {
        actor.require(Role::Moderator)?;
        let note = line(note, "note", REASON_LENGTH)?;
        self.get(actor, id).await?;
        if !self
            .stores
            .submissions
            .reject(id, actor.user_id, &note)
            .await?
        {
            return Err(closed());
        }
        self.get(actor, id).await
    }

    pub async fn hide_product(&self, actor: Actor, id: Uuid, reason: &str) -> DomainResult<()> {
        actor.require(Role::Moderator)?;
        let reason = line(reason, "reason", REASON_LENGTH)?;
        found(self.stores.products.hide(id, &reason).await?, "Product", id)
    }

    pub async fn outdate_report(
        &self,
        actor: Actor,
        id: Uuid,
        reason: Option<&str>,
    ) -> DomainResult<()> {
        actor.require(Role::Moderator)?;
        let reason = optional_line(reason, "reason", REASON_LENGTH)?;
        let changed = self.stores.reports.outdate(id, reason.as_deref()).await?;
        found(changed, "Report", id)
    }

    pub async fn retract_report(&self, actor: Actor, id: Uuid, reason: &str) -> DomainResult<()> {
        actor.require(Role::Moderator)?;
        let reason = line(reason, "reason", REASON_LENGTH)?;
        found(
            self.stores.reports.retract(id, &reason).await?,
            "Report",
            id,
        )
    }

    pub async fn unlink_listing(&self, actor: Actor, id: Uuid) -> DomainResult<()> {
        actor.require(Role::Moderator)?;
        found(self.stores.listings.delete(id).await?, "Listing", id)
    }

    pub async fn contributors(
        &self,
        actor: Actor,
        page: PaginationOptions,
    ) -> DomainResult<PaginatedResult<Contributor>> {
        actor.require(Role::Administrator)?;
        self.stores.contributors.list(checked_page(page)?).await
    }

    pub async fn trust(&self, actor: Actor, user: Uuid, trusted: bool) -> DomainResult<()> {
        actor.require(Role::Administrator)?;
        let changed = self
            .stores
            .contributors
            .trust(user, trusted, actor.user_id)
            .await?;
        found(changed, "Account", user)
    }

    async fn publish(
        &self,
        submission: &Submission,
        approval: Approval,
        note: Option<&str>,
    ) -> DomainResult<Submission> {
        let published = self
            .stores
            .submissions
            .publish(submission, approval, note)
            .await?;
        match published {
            Publication::Published(_) => self
                .stores
                .submissions
                .get(submission.id)
                .await?
                .ok_or_else(|| missing(submission.id)),
            Publication::Closed => Err(closed()),
            Publication::Outdated => Err(outdated()),
            Publication::ProductMissing => Err(DomainError::business_rule(
                "The product is not in the catalog any more.",
                "PRODUCT_MISSING",
            )),
            Publication::BarcodeTaken => Err(DomainError::business_rule(
                "Another product already has this barcode.",
                "BARCODE_TAKEN",
            )),
            Publication::Repeated => Err(DomainError::business_rule(
                "The catalog already has this.",
                "ALREADY_PUBLISHED",
            )),
        }
    }

    /// Cleans the change and refuses what could never be published.
    async fn checked(&self, actor: Actor, change: Change) -> DomainResult<Change> {
        if let Change::Product { details } = change {
            let details = details.checked()?;
            self.check_barcode(&details, None).await?;
            self.check_photo(actor, details.photo_id).await?;
            return Ok(Change::Product { details });
        }
        let id = change.product_id().unwrap_or_default();
        let product = self
            .stores
            .products
            .get(id)
            .await?
            .ok_or_else(|| DomainError::not_found("Product", id.to_string()))?;
        Ok(match change {
            Change::Correction {
                product_id,
                revision,
                details,
                reason,
            } => {
                if revision != product.revision {
                    return Err(outdated());
                }
                let details = details.checked()?;
                if details == product.details {
                    return Err(DomainError::validation("The correction changes nothing."));
                }
                self.check_barcode(&details, Some(product_id)).await?;
                if details.photo_id != product.details.photo_id {
                    self.check_photo(actor, details.photo_id).await?;
                }
                Change::Correction {
                    product_id,
                    revision,
                    details,
                    reason: line(&reason, "reason", REASON_LENGTH)?,
                }
            }
            Change::Report { report } => {
                let today = Timestamp::now().to_zoned(TimeZone::UTC).date();
                Change::Report {
                    report: report.checked(today)?,
                }
            }
            Change::Listing {
                product_id,
                listing,
            } => Change::Listing {
                product_id,
                listing: Listing::parse(&listing.url)?,
            },
            Change::Problem {
                product_id,
                message,
            } => Change::Problem {
                product_id,
                message: line(&message, "message", REASON_LENGTH)?,
            },
            Change::Product { details } => Change::Product { details },
        })
    }

    async fn check_barcode(&self, details: &Details, own: Option<Uuid>) -> DomainResult<()> {
        let Some(barcode) = &details.barcode else {
            return Ok(());
        };
        match self.stores.products.find(barcode).await? {
            Some(product) if Some(product.id) != own => Err(DomainError::business_rule(
                "Another product already has this barcode. Send a correction for it instead.",
                "BARCODE_TAKEN",
            )
            .with_context("productId", product.id.to_string())),
            _ => Ok(()),
        }
    }

    /// Only the uploader may use a photo, so nobody can publish one that waits for review.
    async fn check_photo(&self, actor: Actor, photo: Option<Uuid>) -> DomainResult<()> {
        let Some(photo) = photo else {
            return Ok(());
        };
        if self.stores.photos.is_owner(photo, actor.user_id).await? {
            Ok(())
        } else {
            Err(DomainError::validation("Upload the photo first.").with_field("photoId"))
        }
    }
}

fn found(changed: bool, name: &str, id: Uuid) -> DomainResult<()> {
    if changed {
        Ok(())
    } else {
        Err(DomainError::not_found(name, id.to_string()))
    }
}

fn missing(id: Uuid) -> DomainError {
    DomainError::not_found("Submission", id.to_string())
}

fn closed() -> DomainError {
    DomainError::business_rule(
        "This submission is not waiting for a decision any more.",
        "SUBMISSION_CLOSED",
    )
}

fn outdated() -> DomainError {
    DomainError::business_rule(
        "The product changed after this correction was written. Load it again and send a new correction.",
        "PRODUCT_CHANGED",
    )
}
