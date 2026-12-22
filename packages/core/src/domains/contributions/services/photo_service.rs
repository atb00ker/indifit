use std::sync::Arc;

use async_trait::async_trait;
use uuid::Uuid;

use crate::domains::contributions::entities::actor::{Actor, Role};
use crate::domains::contributions::repositories::PhotoRepository;
use crate::{DomainError, DomainResult};

/// Photos one person may upload in 24 hours.
const DAILY_PHOTOS: u64 = 50;

/// Turns an uploaded picture into a clean JPEG of limited size, without the place, time and
/// device a camera writes into it.
#[async_trait]
pub trait PhotoCleaner: Send + Sync {
    /// Fails with [`DomainError::Validation`] when `content` is not a picture it can read.
    async fn clean(&self, content: Vec<u8>) -> DomainResult<Vec<u8>>;
}

pub struct PhotoService {
    photos: Arc<dyn PhotoRepository>,
    cleaner: Arc<dyn PhotoCleaner>,
}

impl PhotoService {
    pub fn new(photos: Arc<dyn PhotoRepository>, cleaner: Arc<dyn PhotoCleaner>) -> Self {
        Self { photos, cleaner }
    }

    /// Stores a photo that is not public until a product with it is published.
    pub async fn upload(&self, actor: Actor, content: Vec<u8>) -> DomainResult<Uuid> {
        if self.photos.count(actor.user_id).await? >= DAILY_PHOTOS {
            return Err(DomainError::business_rule(
                format!("You can upload {DAILY_PHOTOS} photos a day. Try again tomorrow."),
                "TOO_MANY_PHOTOS",
            ));
        }
        let content = self.cleaner.clean(content).await?;
        self.photos.save(actor.user_id, &content).await
    }

    pub async fn published(&self, id: Uuid) -> DomainResult<Vec<u8>> {
        self.photos.published(id).await?.ok_or_else(|| missing(id))
    }

    /// A photo that may wait for review: for its owner and moderators.
    pub async fn preview(&self, actor: Actor, id: Uuid) -> DomainResult<Vec<u8>> {
        if actor.role < Role::Moderator && !self.photos.is_owner(id, actor.user_id).await? {
            return Err(missing(id));
        }
        self.photos.get(id).await?.ok_or_else(|| missing(id))
    }

    pub async fn clean(&self) -> DomainResult<u64> {
        self.photos.clean().await
    }
}

fn missing(id: Uuid) -> DomainError {
    DomainError::not_found("Photo", id.to_string())
}
