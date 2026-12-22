use uuid::Uuid;

use crate::{DomainError, DomainResult};

/// Declared from lowest to highest, so roles compare.
#[derive(Clone, Copy, Debug, Eq, Ord, PartialEq, PartialOrd)]
pub enum Role {
    /// Submits changes for review.
    Contributor,
    /// Reviews submissions and removes what is wrong.
    Moderator,
    /// Also decides who is trusted.
    Administrator,
}

/// The signed-in caller.
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub struct Actor {
    pub user_id: Uuid,
    pub role: Role,
}

impl Actor {
    pub fn require(self, role: Role) -> DomainResult<()> {
        if self.role >= role {
            return Ok(());
        }
        Err(DomainError::forbidden(match role {
            Role::Administrator => "Only an administrator can do this.",
            Role::Moderator | Role::Contributor => "Only a moderator can do this.",
        }))
    }
}
