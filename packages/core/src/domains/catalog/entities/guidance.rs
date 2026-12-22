//! What the numbers mean for a shopper. `docs/nutrition-guidance.md` names the sources.

use crate::domains::catalog::entities::nutrition::{Basis, Nutrient, Nutrition};
use crate::shared::codes::codes;

codes! {
    Level, "level" {
        Low = "low",
        Medium = "medium",
        High = "high",
    }
}

/// How one nutrient of a packaged food compares with the UK front-of-pack thresholds.
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub struct NutrientLevel {
    pub nutrient: Nutrient,
    pub level: Level,
}

/// The part of a day's reference amount for an average adult, in percent.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct DailyShare {
    pub nutrient: Nutrient,
    pub reference: f64,
    /// In 100 g or 100 ml.
    pub percent: f64,
    /// In one serving, when the serving size is known.
    pub serving_percent: Option<f64>,
}

/// "Low" up to the first amount and "high" above the second, per 100 g and per 100 ml. Sodium
/// thresholds are the salt ones divided by 2.5, in milligrams.
const THRESHOLDS: [(Nutrient, [f64; 2], [f64; 2]); 4] = [
    (Nutrient::Fat, [3.0, 17.5], [1.5, 8.75]),
    (Nutrient::SaturatedFat, [1.5, 5.0], [0.75, 2.5]),
    (Nutrient::Sugars, [5.0, 22.5], [2.5, 11.25]),
    (Nutrient::Sodium, [120.0, 600.0], [120.0, 300.0]),
];

/// The daily amounts Indian labels use (FSSAI Labelling and Display Regulations, 2020).
const DAILY_REFERENCES: [(Nutrient, f64); 6] = [
    (Nutrient::Energy, 2000.0),
    (Nutrient::AddedSugars, 50.0),
    (Nutrient::Fat, 67.0),
    (Nutrient::SaturatedFat, 22.0),
    (Nutrient::TransFat, 2.0),
    (Nutrient::Sodium, 2000.0),
];

/// The levels of the nutrients that are known.
pub fn levels(nutrition: &Nutrition) -> Vec<NutrientLevel> {
    THRESHOLDS
        .into_iter()
        .filter_map(|(nutrient, solid, liquid)| {
            let [low, high] = match nutrition.basis {
                Basis::Gram => solid,
                Basis::Millilitre => liquid,
            };
            let amount = nutrition.amount(nutrient)?;
            let level = if amount <= low {
                Level::Low
            } else if amount <= high {
                Level::Medium
            } else {
                Level::High
            };
            Some(NutrientLevel { nutrient, level })
        })
        .collect()
}

/// The daily shares of the nutrients that are known. `serving` is in the unit of the basis.
pub fn daily_shares(nutrition: &Nutrition, serving: Option<f64>) -> Vec<DailyShare> {
    DAILY_REFERENCES
        .into_iter()
        .filter_map(|(nutrient, reference)| {
            let amount = nutrition.amount(nutrient)?;
            let percent = |amount: f64| (amount / reference * 1000.0).round() / 10.0;
            Some(DailyShare {
                nutrient,
                reference,
                percent: percent(amount),
                serving_percent: serving.map(|serving| percent(amount * serving / 100.0)),
            })
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn nutrition(basis: Basis, amounts: &[(Nutrient, f64)]) -> Nutrition {
        Nutrition::new(basis, amounts.iter().copied().collect()).expect("valid")
    }

    #[test]
    fn grades_known_nutrients_only() {
        let snack = nutrition(
            Basis::Gram,
            &[
                (Nutrient::Fat, 17.5),
                (Nutrient::Sugars, 5.0),
                (Nutrient::Sodium, 601.0),
            ],
        );
        let graded: Vec<_> = levels(&snack)
            .into_iter()
            .map(|graded| (graded.nutrient, graded.level))
            .collect();
        assert_eq!(
            graded,
            [
                (Nutrient::Fat, Level::Medium),
                (Nutrient::Sugars, Level::Low),
                (Nutrient::Sodium, Level::High),
            ]
        );
    }

    #[test]
    fn grades_drinks_more_strictly() {
        let sugars = [(Nutrient::Sugars, 11.3)];
        assert_eq!(
            levels(&nutrition(Basis::Gram, &sugars))[0].level,
            Level::Medium
        );
        assert_eq!(
            levels(&nutrition(Basis::Millilitre, &sugars))[0].level,
            Level::High
        );
    }

    #[test]
    fn compares_with_a_day() {
        let shares = daily_shares(
            &nutrition(Basis::Gram, &[(Nutrient::Sodium, 1000.0)]),
            Some(70.0),
        );
        assert_eq!(shares.len(), 1);
        assert!((shares[0].percent - 50.0).abs() < f64::EPSILON);
        assert_eq!(shares[0].serving_percent, Some(35.0));
    }
}
