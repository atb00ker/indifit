use std::collections::{BTreeMap, HashMap, HashSet};
use std::io::{BufRead, BufReader, Read};

use csv::{ByteRecord, Reader, ReaderBuilder, StringRecord};
use flate2::bufread::MultiGzDecoder;
use indifit_core::{
    Barcode, Basis, Category, Details, DomainError, DomainResult, ImportRecord, Kind, Nutrient,
    Nutrition, Origin, Source,
};
use jiff::Timestamp;

const COUNTRY: &str = "en:india";
const IMAGES: &str = "https://images.openfoodfacts.org/";
const GZIP: [u8; 2] = [0x1f, 0x8b];

/// Records of the sister projects for cosmetics and other goods end up in the export too.
const NOT_FOOD: [&str; 5] = [
    "en:non-food-products",
    "en:incorrect-product-type",
    "en:open-beauty-facts",
    "en:open-pet-food-facts",
    "en:open-products-facts",
];

/// The first tag a product has decides, so specific tags come before the groups they are in.
const CATEGORIES: [(&str, Category); 48] = [
    ("en:noodles", Category::Noodles),
    ("en:pastas", Category::Noodles),
    ("en:breakfast-cereals", Category::Breakfast),
    ("en:mueslis", Category::Breakfast),
    ("en:rolled-flakes", Category::Breakfast),
    ("en:papadum", Category::Snacks),
    ("en:breads", Category::Bakery),
    ("en:biscuits-and-cakes", Category::Bakery),
    ("en:biscuits", Category::Bakery),
    ("en:cakes", Category::Bakery),
    ("en:pickles", Category::Sauces),
    ("en:sauces", Category::Sauces),
    ("en:chutneys", Category::Sauces),
    ("en:crisps", Category::Snacks),
    ("en:chips-and-fries", Category::Snacks),
    ("en:bars", Category::Snacks),
    ("en:honeys", Category::Sweets),
    ("en:chocolates", Category::Sweets),
    ("en:candies", Category::Sweets),
    ("en:confectioneries", Category::Sweets),
    ("en:ice-creams-and-sorbets", Category::Sweets),
    ("en:frozen-desserts", Category::Sweets),
    ("en:sweeteners", Category::Sweets),
    ("en:sweet-spreads", Category::Sweets),
    ("en:ghee", Category::OilsFats),
    ("en:clarified-butter", Category::OilsFats),
    ("en:butters", Category::OilsFats),
    ("en:vegetable-oils", Category::OilsFats),
    ("en:nuts-and-their-products", Category::NutsSeeds),
    ("en:nuts", Category::NutsSeeds),
    ("en:peanut-butters", Category::NutsSeeds),
    ("en:peanuts", Category::NutsSeeds),
    ("en:dried-fruits", Category::Fruits),
    ("en:herbs-and-spices", Category::Spices),
    ("en:spices", Category::Spices),
    ("en:beverages", Category::Beverages),
    (
        "en:beverages-and-beverages-preparations",
        Category::Beverages,
    ),
    ("en:dairies", Category::DairyEggs),
    ("en:eggs", Category::DairyEggs),
    ("en:meats-and-their-products", Category::MeatFish),
    ("en:seafood", Category::MeatFish),
    ("en:meals", Category::Meals),
    ("en:salty-snacks", Category::Snacks),
    ("en:snacks", Category::Snacks),
    ("en:desserts", Category::Sweets),
    ("en:legumes", Category::Pulses),
    ("en:cereals-and-their-products", Category::Grains),
    ("en:fats", Category::OilsFats),
];

/// The columns are grams in 100 g or 100 ml, except energy in kilocalories.
const NUTRIENTS: [(&str, Nutrient); 32] = [
    ("energy-kcal_100g", Nutrient::Energy),
    ("proteins_100g", Nutrient::Protein),
    ("carbohydrates_100g", Nutrient::Carbohydrate),
    ("sugars_100g", Nutrient::Sugars),
    ("added-sugars_100g", Nutrient::AddedSugars),
    ("fiber_100g", Nutrient::Fibre),
    ("fat_100g", Nutrient::Fat),
    ("saturated-fat_100g", Nutrient::SaturatedFat),
    ("trans-fat_100g", Nutrient::TransFat),
    ("monounsaturated-fat_100g", Nutrient::MonounsaturatedFat),
    ("polyunsaturated-fat_100g", Nutrient::PolyunsaturatedFat),
    ("cholesterol_100g", Nutrient::Cholesterol),
    ("sodium_100g", Nutrient::Sodium),
    ("calcium_100g", Nutrient::Calcium),
    ("copper_100g", Nutrient::Copper),
    ("iodine_100g", Nutrient::Iodine),
    ("iron_100g", Nutrient::Iron),
    ("magnesium_100g", Nutrient::Magnesium),
    ("phosphorus_100g", Nutrient::Phosphorus),
    ("potassium_100g", Nutrient::Potassium),
    ("selenium_100g", Nutrient::Selenium),
    ("zinc_100g", Nutrient::Zinc),
    ("vitamin-a_100g", Nutrient::VitaminA),
    ("vitamin-b1_100g", Nutrient::Thiamin),
    ("vitamin-b2_100g", Nutrient::Riboflavin),
    ("vitamin-pp_100g", Nutrient::Niacin),
    ("vitamin-b6_100g", Nutrient::VitaminB6),
    ("vitamin-b12_100g", Nutrient::VitaminB12),
    ("vitamin-c_100g", Nutrient::VitaminC),
    ("vitamin-d_100g", Nutrient::VitaminD),
    ("vitamin-e_100g", Nutrient::VitaminE),
    ("vitamin-k_100g", Nutrient::VitaminK),
];

/// The products sold in India from Open Food Facts' CSV export, plain or gzipped. The file has
/// every product of the world, so it is read as a stream.
pub struct OpenFoodFacts<'a> {
    rows: Reader<Box<dyn Read + 'a>>,
    columns: HashMap<String, usize>,
    skipped: u64,
}

impl<'a> OpenFoodFacts<'a> {
    pub fn new(source: impl Read + 'a) -> DomainResult<Self> {
        let mut source = BufReader::with_capacity(1 << 16, source);
        let start = source.fill_buf().map_err(unreadable)?;
        let source: Box<dyn Read + 'a> = if start.starts_with(&GZIP) {
            Box::new(MultiGzDecoder::new(source))
        } else {
            Box::new(source)
        };
        let mut rows = ReaderBuilder::new()
            .delimiter(b'\t')
            .quoting(false)
            .flexible(true)
            .from_reader(source);
        let columns: HashMap<String, usize> = rows
            .headers()
            .map_err(unreadable)?
            .iter()
            .enumerate()
            .map(|(index, name)| (name.to_owned(), index))
            .collect();
        for needed in ["code", "product_name", "countries_tags"] {
            if !columns.contains_key(needed) {
                return Err(DomainError::validation(format!(
                    "This is not the Open Food Facts CSV export: it has no column {needed}."
                )));
            }
        }
        Ok(Self {
            rows,
            columns,
            skipped: 0,
        })
    }

    /// Products of India left out so far, for want of a name or a barcode that names one product.
    pub fn skipped(&self) -> u64 {
        self.skipped
    }
}

impl Iterator for OpenFoodFacts<'_> {
    type Item = DomainResult<ImportRecord>;

    fn next(&mut self) -> Option<Self::Item> {
        let mut bytes = ByteRecord::new();
        loop {
            match self.rows.read_byte_record(&mut bytes) {
                Ok(true) => {}
                Ok(false) => return None,
                Err(error) => return Some(Err(unreadable(error))),
            }
            let row = Row {
                columns: &self.columns,
                cells: StringRecord::from_byte_record_lossy(std::mem::take(&mut bytes)),
            };
            if !row.tags("countries_tags").contains(COUNTRY) {
                continue;
            }
            match row.record() {
                Some(record) => return Some(Ok(record)),
                None => self.skipped += 1,
            }
        }
    }
}

fn unreadable(error: impl Into<indifit_core::BoxError>) -> DomainError {
    DomainError::internal("datasets.open_food_facts.read.failed", error)
}

struct Row<'a> {
    columns: &'a HashMap<String, usize>,
    cells: StringRecord,
}

impl Row<'_> {
    fn text(&self, column: &str) -> Option<&str> {
        let cell = self.cells.get(*self.columns.get(column)?)?.trim();
        (!cell.is_empty()).then_some(cell)
    }

    fn number(&self, column: &str) -> Option<f64> {
        self.text(column)?.parse().ok()
    }

    fn tags(&self, column: &str) -> HashSet<&str> {
        let tags = self.text(column).unwrap_or_default();
        tags.split(',').map(str::trim).collect()
    }

    fn record(&self) -> Option<ImportRecord> {
        let code = self.text("code")?;
        let barcode: Barcode = code.parse().ok()?;
        let tags = self.tags("categories_tags");
        if NOT_FOOD.iter().any(|tag| tags.contains(tag)) {
            return None;
        }
        let basis = self.basis(&tags);
        let nutrition = self.nutrition(basis);
        let details = Details {
            kind: Kind::Packaged,
            category: CATEGORIES
                .iter()
                .find(|(tag, _)| tags.contains(tag))
                .map_or(Category::Other, |(_, category)| *category),
            name: self.text("product_name")?.to_owned(),
            brand: self
                .text("brands")
                .and_then(|brands| brands.split(',').next())
                .map(str::to_owned),
            quantity: self.text("quantity").map(str::to_owned),
            barcode: Some(barcode.clone()),
            description: self.text("generic_name").map(str::to_owned),
            aliases: Vec::new(),
            ingredients: self.text("ingredients_text").map(str::to_owned),
            allergens: self
                .text("allergens_en")
                .map(|list| list.split(',').map(str::to_owned).collect())
                .unwrap_or_default(),
            serving: self.serving(basis),
            nutrition,
            photo_id: None,
        };
        Some(ImportRecord {
            details: details.checked().ok()?,
            origin: Origin {
                source: Source::OpenFoodFacts,
                reference: Some(barcode.to_string()),
                url: Some(format!("https://world.openfoodfacts.org/product/{code}")),
                updated_at: self
                    .text("last_modified_t")
                    .and_then(|seconds| seconds.parse().ok())
                    .and_then(|seconds| Timestamp::from_second(seconds).ok()),
            },
            image_url: self
                .text("image_url")
                .filter(|url| url.starts_with(IMAGES))
                .map(str::to_owned),
        })
    }

    /// The export does not say whether amounts are for 100 g or 100 ml. Labels use millilitres
    /// for drinks, so a drink sold by volume has them.
    fn basis(&self, tags: &HashSet<&str>) -> Basis {
        let drink = ["en:beverages", "en:dairy-drinks", "en:milks"]
            .iter()
            .any(|tag| tags.contains(tag));
        let volume = self
            .text("quantity")
            .is_some_and(|quantity| unit(quantity) == Some(Basis::Millilitre));
        if drink && volume {
            Basis::Millilitre
        } else {
            Basis::Gram
        }
    }

    /// The serving in the unit of `basis`, or `None` when the label uses another unit.
    fn serving(&self, basis: Basis) -> Option<f64> {
        let size = self.text("serving_size")?;
        let amount = self.number("serving_quantity")?;
        (unit(size) == Some(basis) && amount > 0.0 && amount <= 2000.0).then_some(amount)
    }

    /// Volunteers type these numbers from labels. What contradicts itself becomes unknown,
    /// because a wrong number is worse than none.
    fn nutrition(&self, basis: Basis) -> Option<Nutrition> {
        let mut amounts: BTreeMap<Nutrient, f64> = NUTRIENTS
            .iter()
            .filter_map(|(column, nutrient)| {
                Some((*nutrient, nutrient.amount_grams(self.number(column)?)))
            })
            .collect();
        if let (Some(sodium), Some(salt)) = (self.number("sodium_100g"), self.number("salt_100g"))
            && (salt - sodium * 2.5).abs() > 0.05 + salt * 0.1
        {
            amounts.remove(&Nutrient::Sodium);
        }
        if let (Some(added), Some(sugars)) = (
            amounts.get(&Nutrient::AddedSugars),
            amounts.get(&Nutrient::Sugars),
        ) && added > sugars
        {
            amounts.remove(&Nutrient::AddedSugars);
        }
        Nutrition::new(basis, amounts).ok()
    }
}

/// Reads `70 g`, `1 kg`, `500ml` or `1.5 L`.
fn unit(quantity: &str) -> Option<Basis> {
    let quantity = quantity.trim().to_lowercase();
    let unit = quantity.trim_start_matches(|symbol: char| !symbol.is_alphabetic());
    match unit.trim_end_matches('.') {
        "g" | "gm" | "gms" | "gram" | "grams" | "kg" => Some(Basis::Gram),
        "ml" | "cl" | "l" | "ltr" | "litre" | "liter" | "litres" => Some(Basis::Millilitre),
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use std::io::Write;

    use flate2::Compression;
    use flate2::write::GzEncoder;

    use super::*;

    const HEADER: &str = "code\tproduct_name\tbrands\tquantity\tcategories_tags\tcountries_tags\t\
        serving_size\tserving_quantity\timage_url\tenergy-kcal_100g\tfat_100g\tsugars_100g\t\
        added-sugars_100g\tsalt_100g\tsodium_100g\tcalcium_100g";
    const NOODLES: &str = "8901058000290\tMasala \"2 Minute\" Noodles\tMaggi,Nestle\t70 g\t\
        en:snacks,en:noodles\ten:france,en:india\t70 g\t70\t\
        https://images.openfoodfacts.org/a.jpg\t427\t15.7\t1.8\t1.2\t2.95\t1.18\t0.02";

    fn read(rows: &[&str]) -> (Vec<ImportRecord>, u64) {
        let file = format!("{HEADER}\n{}\n", rows.join("\n"));
        let mut records = OpenFoodFacts::new(file.as_bytes()).expect("a table");
        let found = records
            .by_ref()
            .collect::<DomainResult<_>>()
            .expect("readable");
        (found, records.skipped())
    }

    #[test]
    fn reads_a_product() {
        let (records, skipped) = read(&[NOODLES]);
        assert_eq!((records.len(), skipped), (1, 0));
        let record = &records[0];
        assert_eq!(record.details.name, "Masala \"2 Minute\" Noodles");
        assert_eq!(record.details.brand.as_deref(), Some("Maggi"));
        assert_eq!(record.details.category, Category::Noodles);
        assert_eq!(record.details.serving, Some(70.0));
        assert_eq!(record.origin.reference.as_deref(), Some("8901058000290"));
        assert_eq!(
            record.origin.url.as_deref(),
            Some("https://world.openfoodfacts.org/product/8901058000290")
        );
        let nutrition = record.details.nutrition.as_ref().expect("known");
        assert_eq!(nutrition.amount(Nutrient::Sodium), Some(1180.0));
        assert_eq!(nutrition.amount(Nutrient::Calcium), Some(20.0));
        assert_eq!(nutrition.amount(Nutrient::Protein), None);
    }

    #[test]
    fn reads_the_gzipped_export() {
        let mut packed = GzEncoder::new(Vec::new(), Compression::fast());
        write!(packed, "{HEADER}\n{NOODLES}\n").expect("written");
        let packed = packed.finish().expect("closed");
        assert_eq!(
            OpenFoodFacts::new(packed.as_slice())
                .expect("a table")
                .count(),
            1
        );
    }

    #[test]
    fn leaves_out_other_countries_and_unusable_records() {
        let abroad = NOODLES.replace("en:france,en:india", "en:france");
        let mistyped = NOODLES.replace("8901058000290", "8901058000291");
        let unnamed = NOODLES.replace("Masala \"2 Minute\" Noodles", "");
        let soap = NOODLES.replace("en:snacks", "en:open-beauty-facts");
        let (records, skipped) = read(&[&abroad, &mistyped, &unnamed, &soap]);
        assert_eq!((records.len(), skipped), (0, 3));
    }

    #[test]
    fn prefers_unknown_to_contradictory_numbers() {
        let salty = NOODLES.replace("2.95\t1.18", "6\t0.213");
        let sweet = NOODLES.replace("1.8\t1.2", "1.8\t50");
        let heavy = NOODLES.replace("427\t15.7", "427\t157");
        let (records, _) = read(&[&salty, &sweet, &heavy]);
        let amount = |index: usize, nutrient| {
            let nutrition = records[index].details.nutrition.as_ref();
            nutrition.and_then(|nutrition| nutrition.amount(nutrient))
        };
        assert_eq!(amount(0, Nutrient::Sodium), None);
        assert_eq!(amount(0, Nutrient::Fat), Some(15.7));
        assert_eq!(amount(1, Nutrient::AddedSugars), None);
        assert_eq!(amount(1, Nutrient::Sugars), Some(1.8));
        assert_eq!(records[2].details.nutrition, None);
    }

    #[test]
    fn counts_drinks_by_volume() {
        let drink = NOODLES
            .replace("en:snacks,en:noodles", "en:beverages")
            .replace("70 g\t70", "200ml\t200")
            .replace("\t70 g\t", "\t1.5 L\t");
        let (records, _) = read(&[&drink]);
        assert_eq!(records[0].details.category, Category::Beverages);
        let nutrition = records[0].details.nutrition.as_ref().expect("known");
        assert_eq!(nutrition.basis, Basis::Millilitre);
        assert_eq!(records[0].details.serving, Some(200.0));
    }

    #[test]
    fn refuses_another_file() {
        assert!(OpenFoodFacts::new(b"a,b\n1,2\n".as_slice()).is_err());
    }
}
