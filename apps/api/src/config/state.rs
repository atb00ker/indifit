use std::sync::Arc;

use indifit_core::{CatalogService, ContributionService, MatchService, PhotoService};
use indifit_database::DbPool;
use rsauth::RsAuth;

use crate::config::AppConfig;

/// Shared state handed to every handler via `State<AppState>`.
#[derive(Clone)]
pub struct AppState {
    pub config: Arc<AppConfig>,
    pub db: DbPool,
    pub auth: RsAuth,
    pub catalog: Arc<CatalogService>,
    pub matches: Arc<MatchService>,
    pub contributions: Arc<ContributionService>,
    pub photos: Arc<PhotoService>,
}
