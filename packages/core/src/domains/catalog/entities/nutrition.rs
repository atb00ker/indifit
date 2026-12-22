use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};

use crate::shared::codes::codes;
use crate::{DomainError, DomainResult};

codes! {
    /// What the amounts of a [`Nutrition`] count: 100 grams or 100 millilitres.
    Basis, "nutrition.basis" {
        Gram = "g",
        Millilitre = "ml",
    }
}

codes! {
    Unit, "unit" {
        Kilocalorie = "kcal",
        Gram = "g",
        Milligram = "mg",
        Microgram = "ug",
    }
}

codes! {
    /// Macronutrients come first, in the order of an Indian nutrition label, then
    /// minerals and vitamins.
    Nutrient, "nutrition.amounts" {
        Energy = "energy",
        Protein = "protein",
        Carbohydrate = "carbohydrate",
        Sugars = "sugars",
        AddedSugars = "added-sugars",
        Fibre = "fibre",
        Fat = "fat",
        SaturatedFat = "saturated-fat",
        TransFat = "trans-fat",
        MonounsaturatedFat = "monounsaturated-fat",
        PolyunsaturatedFat = "polyunsaturated-fat",
        Cholesterol = "cholesterol",
        Sodium = "sodium",
        Calcium = "calcium",
        Copper = "copper",
        Iodine = "iodine",
        Iron = "iron",
        Magnesium = "magnesium",
        Phosphorus = "phosphorus",
        Potassium = "potassium",
        Selenium = "selenium",
        Zinc = "zinc",
        VitaminA = "vitamin-a",
        Thiamin = "vitamin-b1",
        Riboflavin = "vitamin-b2",
        Niacin = "vitamin-b3",
        VitaminB6 = "vitamin-b6",
        Folate = "folate",
        VitaminB12 = "vitamin-b12",
        VitaminC = "vitamin-c",
        VitaminD = "vitamin-d",
        VitaminE = "vitamin-e",
        VitaminK = "vitamin-k",
    }
}

impl Nutrient {
    pub fn unit(self) -> Unit {
        match self {
            Self::Energy => Unit::Kilocalorie,
            Self::Protein
            | Self::Carbohydrate
            | Self::Sugars
            | Self::AddedSugars
            | Self::Fibre
            | Self::Fat
            | Self::SaturatedFat
            | Self::TransFat
            | Self::MonounsaturatedFat
            | Self::PolyunsaturatedFat => Unit::Gram,
            Self::Iodine
            | Self::Selenium
            | Self::VitaminA
            | Self::Folate
            | Self::VitaminB12
            | Self::VitaminD
            | Self::VitaminK => Unit::Microgram,
            _ => Unit::Milligram,
        }
    }

    pub fn is_macro(self) -> bool {
        self <= Self::Sodium
    }

    /// `grams` in this nutrient's own unit.
    pub fn amount_grams(self, grams: f64) -> f64 {
        match self.unit() {
            Unit::Milligram => grams * 1e3,
            Unit::Microgram => grams * 1e6,
            Unit::Gram | Unit::Kilocalorie => grams,
        }
    }
}

/// Pure fat has about 900 kcal per 100 g, the most any food has.
const ENERGY_MAX: f64 = 905.0;
/// Labels round each value, so a part may look slightly larger than its whole.
const ROUNDING: f64 = 1.0;
/// Oils and syrups weigh up to about 1.4 g per millilitre.
const VOLUME_MASS: f64 = 140.0;

/// The amounts in 100 g or 100 ml, each in [`Nutrient::unit`]. A nutrient that is not listed is
/// unknown, which is not the same as zero.
#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
pub struct Nutrition {
    pub basis: Basis,
    pub amounts: BTreeMap<Nutrient, f64>,
}

impl Nutrition {
    /// Refuses amounts that no food can have, which are typing or unit errors.
    pub fn new(basis: Basis, amounts: BTreeMap<Nutrient, f64>) -> DomainResult<Self> {
        let refused =
            |message: String| DomainError::validation(message).with_field("nutrition.amounts");
        if amounts.is_empty() {
            return Err(refused("Enter at least one nutrient.".to_owned()));
        }
        let mass = match basis {
            Basis::Gram => 100.0,
            Basis::Millilitre => VOLUME_MASS,
        };
        for (nutrient, amount) in &amounts {
            let max = match nutrient {
                Nutrient::Energy => ENERGY_MAX * mass / 100.0,
                _ => nutrient.amount_grams(mass),
            };
            if !amount.is_finite() || *amount < 0.0 || *amount > max {
                return Err(refused(format!(
                    "{nutrient} must be between 0 and {max} {}.",
                    nutrient.unit()
                )));
            }
        }
        let nutrition = Self {
            basis,
            amounts: amounts
                .into_iter()
                .map(|(nutrient, amount)| (nutrient, (amount * 1e4).round() / 1e4))
                .collect(),
        };
        for (part, whole) in [
            (Nutrient::SaturatedFat, Nutrient::Fat),
            (Nutrient::TransFat, Nutrient::Fat),
            (Nutrient::Sugars, Nutrient::Carbohydrate),
            (Nutrient::AddedSugars, Nutrient::Sugars),
        ] {
            if let (Some(part_amount), Some(whole_amount)) =
                (nutrition.amount(part), nutrition.amount(whole))
                && part_amount > whole_amount + ROUNDING
            {
                return Err(refused(format!("{part} cannot be more than {whole}.")));
            }
        }
        let total: f64 = [Nutrient::Protein, Nutrient::Carbohydrate, Nutrient::Fat]
            .into_iter()
            .filter_map(|nutrient| nutrition.amount(nutrient))
            .sum();
        if total > mass + 5.0 {
            return Err(refused(
                "Protein, carbohydrate and fat add up to more than the food weighs.".to_owned(),
            ));
        }
        Ok(nutrition)
    }

    pub fn amount(&self, nutrient: Nutrient) -> Option<f64> {
        self.amounts.get(&nutrient).copied()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn nutrition(amounts: &[(Nutrient, f64)]) -> DomainResult<Nutrition> {
        Nutrition::new(Basis::Gram, amounts.iter().copied().collect())
    }

    #[test]
    fn keeps_unknown_apart_from_zero() {
        let known = nutrition(&[(Nutrient::Sugars, 0.0)]).expect("valid");
        assert_eq!(known.amount(Nutrient::Sugars), Some(0.0));
        assert_eq!(known.amount(Nutrient::Fat), None);
    }

    #[test]
    fn refuses_impossible_amounts() {
        for amounts in [
            vec![],
            vec![(Nutrient::Fat, -1.0)],
            vec![(Nutrient::Fat, f64::NAN)],
            vec![(Nutrient::Protein, 101.0)],
            vec![(Nutrient::Energy, 1500.0)],
            vec![(Nutrient::Fat, 10.0), (Nutrient::SaturatedFat, 20.0)],
            vec![(Nutrient::Sugars, 34.0), (Nutrient::AddedSugars, 50.0)],
            vec![(Nutrient::Fat, 60.0), (Nutrient::Carbohydrate, 60.0)],
        ] {
            assert!(nutrition(&amounts).is_err(), "{amounts:?}");
        }
    }

    #[test]
    fn converts_grams_to_the_unit_of_a_nutrient() {
        assert!((Nutrient::Iron.amount_grams(0.00144) - 1.44).abs() < 1e-9);
        assert!((Nutrient::VitaminB12.amount_grams(0.000_002) - 2.0).abs() < 1e-9);
        assert!((Nutrient::Fat.amount_grams(3.0) - 3.0).abs() < 1e-9);
    }

    #[test]
    fn sorts_macronutrients_first() {
        assert!(Nutrient::Sodium.is_macro());
        assert!(!Nutrient::Calcium.is_macro());
    }
}
