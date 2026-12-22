use std::collections::BTreeSet;

use jiff::Timestamp;
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::domains::catalog::entities::barcode::Barcode;
use crate::domains::catalog::entities::nutrition::Nutrition;
use crate::shared::codes::codes;
use crate::shared::text::{line, lines, optional_line, words};
use crate::{DomainError, DomainResult};

codes! {
    Kind, "kind" {
        /// Sold loose and the same everywhere: fruit, vegetables, grains, spices.
        Fresh = "fresh",
        /// One product of one brand in one pack size.
        Packaged = "packaged",
    }
}

codes! {
    Category, "category" {
        Fruits = "fruits",
        Vegetables = "vegetables",
        Grains = "grains",
        Pulses = "pulses",
        NutsSeeds = "nuts-seeds",
        Spices = "spices",
        DairyEggs = "dairy-eggs",
        MeatFish = "meat-fish",
        OilsFats = "oils-fats",
        Breakfast = "breakfast",
        Noodles = "noodles-pasta",
        Bakery = "bakery-biscuits",
        Snacks = "snacks",
        Sweets = "sweets",
        Beverages = "beverages",
        Sauces = "sauces-pickles",
        Meals = "ready-meals",
        Other = "other",
    }
}

codes! {
    /// Where a product record comes from. `docs/data-sources.md` has the license of each.
    Source, "source" {
        Usda = "usda",
        OpenFoodFacts = "open-food-facts",
        Community = "community",
    }
}

const SERVING_MAX: f64 = 2000.0;

/// What a product is, as people may correct it.
#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
pub struct Details {
    pub kind: Kind,
    pub category: Category,
    pub name: String,
    pub brand: Option<String>,
    /// The pack size as printed, for example `70 g`. Packs of another size are other products.
    pub quantity: Option<String>,
    pub barcode: Option<Barcode>,
    pub description: Option<String>,
    /// Other names people search for, for example `aam` for a mango.
    pub aliases: Vec<String>,
    /// As printed on the pack.
    pub ingredients: Option<String>,
    pub allergens: Vec<String>,
    pub nutrition: Option<Nutrition>,
    /// One serving in the unit of the nutrition basis.
    pub serving: Option<f64>,
    /// An uploaded photo.
    pub photo_id: Option<Uuid>,
}

impl Details {
    /// Cleans the text and checks every field.
    pub fn checked(self) -> DomainResult<Self> {
        let fresh = self.kind == Kind::Fresh;
        if fresh && (self.barcode.is_some() || self.brand.is_some()) {
            return Err(DomainError::validation(
                "A fresh food has no brand or barcode. Choose the packaged kind for this product.",
            )
            .with_field("kind"));
        }
        if self
            .serving
            .is_some_and(|serving| !(serving > 0.0 && serving <= SERVING_MAX))
        {
            return Err(DomainError::validation(format!(
                "A serving is more than 0 and at most {SERVING_MAX}."
            ))
            .with_field("serving"));
        }
        let nutrition = self
            .nutrition
            .map(|nutrition| Nutrition::new(nutrition.basis, nutrition.amounts))
            .transpose()?;
        Ok(Self {
            name: line(&self.name, "name", 200)?,
            brand: optional_line(self.brand.as_deref(), "brand", 100)?,
            quantity: optional_line(self.quantity.as_deref(), "quantity", 60)?,
            description: optional_line(self.description.as_deref(), "description", 2000)?,
            aliases: lines(&self.aliases, "aliases", 20, 60)?,
            ingredients: optional_line(self.ingredients.as_deref(), "ingredients", 5000)?,
            allergens: lines(&self.allergens, "allergens", 30, 60)?,
            nutrition,
            ..self
        })
    }

    /// The words a search looks at, in lower case.
    pub fn search_text(&self) -> String {
        let mut words = vec![self.name.as_str()];
        words.extend(self.brand.as_deref());
        words.extend(self.quantity.as_deref());
        words.extend(self.aliases.iter().map(String::as_str));
        words.push(self.category.as_str());
        words.join(" ").to_lowercase()
    }

    /// The distinct words of the name and brand, which a shop's title of the product contains.
    /// None when the name has no letter or digit, because the brand alone names no product.
    pub fn title_words(&self) -> BTreeSet<String> {
        let mut found: BTreeSet<String> = words(&self.name).collect();
        if !found.is_empty() {
            found.extend(words(self.brand.as_deref().unwrap_or_default()));
        }
        found
    }
}

/// The record a product came from.
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Origin {
    pub source: Source,
    /// The record's id at the source.
    pub reference: Option<String>,
    pub url: Option<String>,
    /// When the source last changed the record.
    pub updated_at: Option<Timestamp>,
}

#[derive(Clone, Debug, PartialEq)]
pub struct Product {
    pub id: Uuid,
    pub details: Details,
    pub origin: Origin,
    /// A photo at the source, shown while there is no uploaded one.
    pub image_url: Option<String>,
    /// Goes up with every change, so a correction cannot overwrite one its author never saw.
    pub revision: i32,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
    /// When a contributor's correction was last published. Imports leave such a product alone.
    pub corrected_at: Option<Timestamp>,
}

/// An earlier version of a product and why it changed.
#[derive(Clone, Debug, PartialEq)]
pub struct Revision {
    pub revision: i32,
    pub details: Details,
    pub replaced_at: Timestamp,
    pub reason: String,
}

/// One record of an open data set.
#[derive(Clone, Debug, PartialEq)]
pub struct ImportRecord {
    pub details: Details,
    pub origin: Origin,
    pub image_url: Option<String>,
}

#[derive(Clone, Copy, Debug, Default, Eq, PartialEq)]
pub struct ImportCount {
    pub added: u64,
    pub updated: u64,
    /// Unchanged, corrected by a contributor, hidden, or the barcode belongs to another product.
    pub kept: u64,
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::testing::details;

    #[test]
    fn cleans_details() {
        let checked = Details {
            name: "  Masala   Oats ".to_owned(),
            brand: Some(" ".to_owned()),
            aliases: vec!["Jaee".to_owned(), "jaee".to_owned()],
            ..details("x")
        }
        .checked()
        .expect("valid");
        assert_eq!(checked.name, "Masala Oats");
        assert_eq!(checked.brand, None);
        assert_eq!(checked.aliases, ["Jaee"]);
        assert_eq!(checked.search_text(), "masala oats 70 g jaee noodles-pasta");
    }

    #[test]
    fn refuses_branded_fresh_food_and_odd_servings() {
        let branded = Details {
            kind: Kind::Fresh,
            brand: Some("Farm".to_owned()),
            ..details("Apple")
        };
        assert!(branded.checked().is_err());
        for serving in [0.0, -1.0, f64::NAN, 1e9] {
            let odd = Details {
                serving: Some(serving),
                ..details("Oats")
            };
            assert!(odd.checked().is_err(), "{serving}");
        }
    }
}
