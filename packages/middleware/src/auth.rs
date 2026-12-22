//! The rsauth adapter: the signed-in caller for handlers, and rsauth's `AuthError` answered with
//! the shared error body.
//!
//! The API mounts rsauth's router at `/api` and its guard in front of the routes that need an
//! account (`apps/api/src/routes/mod.rs`). Handlers behind the guard take a [`Caller`], so they
//! never name rsauth types.

use axum::extract::FromRequestParts;
use axum::http::request::Parts;
use indifit_core::{Actor, Role};
use rsauth::{AuthError, AuthUser};

use crate::error_handler::HttpError;

/// The signed-in caller of a guarded route. Read from the database on every request, so a
/// disabled account or a lost role takes effect at once.
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub struct Caller(pub Actor);

impl<S: Send + Sync> FromRequestParts<S> for Caller {
    type Rejection = HttpError;

    async fn from_request_parts(parts: &mut Parts, state: &S) -> Result<Self, Self::Rejection> {
        // Answers `500` (and logs `rsauth.guard.missing`) on a route without the guard in front.
        let user = AuthUser::from_request_parts(parts, state)
            .await
            .map_err(|error| HttpError::Auth(Box::new(error)))?;
        let role = if user.has_role(rsauth::Role::Administrator) {
            Role::Administrator
        } else if user.has_role(rsauth::Role::Manager) {
            Role::Moderator
        } else {
            Role::Contributor
        };
        Ok(Self(Actor {
            user_id: user.user_id.as_uuid(),
            role,
        }))
    }
}

impl From<AuthError> for HttpError {
    fn from(error: AuthError) -> Self {
        Self::Auth(Box::new(rsauth::HttpError::from(error)))
    }
}
