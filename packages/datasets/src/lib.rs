//! Readers for the open food data sets the catalog starts from. `docs/data-sources.md` has the
//! license of each and how to refresh it.
//!
//! Readers turn records into `ImportRecord`s and leave out what they cannot trust. They do not
//! write anything.

mod fresh_foods;
mod open_food_facts;

pub use crate::fresh_foods::fresh_foods;
pub use crate::open_food_facts::OpenFoodFacts;
