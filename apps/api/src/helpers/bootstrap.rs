//! The composition root prepares the schema and wires the services before the HTTP app is built.

use std::sync::Arc;
use std::time::Duration;

use indifit_core::{
    BoxError, CatalogService, ContributionService, ContributionStores, MatchService, PhotoService,
};
use indifit_database::operations::migrate;
use indifit_database::{
    DbPool, Env, SqlxContributorRepository, SqlxListingRepository, SqlxPhotoRepository,
    SqlxProductRepository, SqlxReportRepository, SqlxSubmissionRepository,
};
use indifit_logger::LoggerOptions;
use rsauth::{AuthConfig, RsAuth};

use crate::config::{AppConfig, AppState};
use crate::helpers::photos::JpegCleaner;

const CLEAN_INTERVAL: Duration = Duration::from_hours(1);

/// Builds the state from the process environment. Must run inside a Tokio runtime.
pub async fn load() -> Result<AppState, BoxError> {
    let env = Env::load();
    let config = AppConfig::parse(&env)?;
    indifit_logger::init(LoggerOptions {
        environment: config.environment,
        level: config.log_level,
    })?;
    let settings = AuthConfig::parse(env.vars())?;

    let db = indifit_database::create_pool(&config.db);
    migrate::prepare(&db, config.auto_migrate).await?;
    let auth = RsAuth::builder()
        .pool(db.clone())
        .config(settings)
        .build()
        .await?;
    Ok(wire(config, db, auth))
}

pub fn wire(config: AppConfig, db: DbPool, auth: RsAuth) -> AppState {
    let products = Arc::new(SqlxProductRepository::new(db.clone()));
    let reports = Arc::new(SqlxReportRepository::new(db.clone()));
    let listings = Arc::new(SqlxListingRepository::new(db.clone()));
    let photos = Arc::new(SqlxPhotoRepository::new(db.clone()));

    let catalog = Arc::new(CatalogService::new(
        products.clone(),
        reports.clone(),
        listings.clone(),
    ));
    let matches = MatchService::new(catalog.clone(), products.clone(), listings.clone());
    let contributions = ContributionService::new(ContributionStores {
        submissions: Arc::new(SqlxSubmissionRepository::new(db.clone())),
        contributors: Arc::new(SqlxContributorRepository::new(db.clone())),
        photos: photos.clone(),
        products,
        reports,
        listings,
    });
    AppState {
        config: Arc::new(config),
        db,
        auth,
        catalog,
        matches: Arc::new(matches),
        contributions: Arc::new(contributions),
        photos: Arc::new(PhotoService::new(photos, Arc::new(JpegCleaner::default()))),
    }
}

/// Deletes expired sessions and photos nobody submitted, every hour while the server runs.
pub fn clean_hourly(state: &AppState) {
    let sessions = state.auth.service().clone();
    let photos = state.photos.clone();
    tokio::spawn(async move {
        let mut hourly = tokio::time::interval(CLEAN_INTERVAL);
        loop {
            hourly.tick().await;
            if let Err(error) = sessions.purge().await {
                tracing::warn!(error = %error, "api.sessions.purge.failed");
            }
            match photos.clean().await {
                Ok(0) => {}
                Ok(deleted) => tracing::info!(deleted, "api.photos.cleaned"),
                Err(error) => tracing::warn!(error = %error, "api.photos.clean.failed"),
            }
        }
    });
}
