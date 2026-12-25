mod grant;

pub(crate) use crate::operations::readonly::grant::valid_role_name;
pub use crate::operations::readonly::grant::{GrantError, grant};
