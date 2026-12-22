use std::collections::BTreeMap;

use indifit_core::{
    Basis, Category, Details, DomainError, DomainResult, ImportRecord, Kind, Nutrient, Nutrition,
    Origin, Source,
};
use serde::Deserialize;

/// Written by `scripts/build-fresh-foods.mjs`.
const FOODS: &str = include_str!("../data/fresh-foods.json");

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Food {
    fdc_id: u32,
    description: String,
    category: Category,
    name: String,
    aliases: Vec<String>,
    amounts: BTreeMap<Nutrient, f64>,
}

/// Fresh foods sold in India with the nutrition USDA measured for them.
pub fn fresh_foods() -> DomainResult<Vec<ImportRecord>> {
    let foods: Vec<Food> = serde_json::from_str(FOODS)
        .map_err(|error| DomainError::internal("datasets.fresh_foods.parse.failed", error))?;
    foods.into_iter().map(record).collect()
}

fn record(food: Food) -> DomainResult<ImportRecord> {
    let details = Details {
        kind: Kind::Fresh,
        category: food.category,
        name: food.name,
        brand: None,
        quantity: None,
        barcode: None,
        description: Some(format!(
            "The nutrition is what the USDA measured in the United States for \"{}\". \
             Varieties sold in India can differ.",
            food.description
        )),
        aliases: food.aliases,
        ingredients: None,
        allergens: Vec::new(),
        nutrition: Some(Nutrition::new(Basis::Gram, food.amounts)?),
        serving: None,
        photo_id: None,
    };
    Ok(ImportRecord {
        details: details.checked()?,
        origin: Origin {
            source: Source::Usda,
            reference: Some(food.fdc_id.to_string()),
            url: Some(format!(
                "https://fdc.nal.usda.gov/food-details/{}/nutrients",
                food.fdc_id
            )),
            updated_at: None,
        },
        image_url: None,
    })
}

#[cfg(test)]
mod tests {
    use std::collections::HashSet;

    use super::*;

    #[test]
    fn every_food_is_valid_and_listed_once() {
        let foods = fresh_foods().expect("valid");
        let names: HashSet<_> = foods.iter().map(|food| &food.details.name).collect();
        let references: HashSet<_> = foods.iter().map(|food| &food.origin.reference).collect();
        assert_eq!(names.len(), foods.len());
        assert_eq!(references.len(), foods.len());
        for food in &foods {
            let nutrition = food.details.nutrition.as_ref().expect("known");
            assert!(
                nutrition.amount(Nutrient::Energy).is_some(),
                "{}",
                food.details.name
            );
        }
    }

    #[test]
    fn finds_foods_by_their_indian_names() {
        let foods = fresh_foods().expect("valid");
        let mango = foods
            .iter()
            .find(|food| food.details.search_text().contains("aam"))
            .expect("listed");
        assert_eq!(mango.details.name, "Mango");
        let nutrition = mango.details.nutrition.as_ref().expect("known");
        assert_eq!(nutrition.amount(Nutrient::VitaminC), Some(36.4));
    }
}
