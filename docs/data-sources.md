# Data Sources

Only data whose license allows it goes into the catalog. `GET /api/v1/sources` gives the credit of each source, and every product names its source. Clients must show both.

| Source | What | License | Obligation |
| --- | --- | --- | --- |
| [USDA FoodData Central](https://fdc.nal.usda.gov/), SR Legacy | 152 fresh foods, chosen by hand | Public domain, [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | None. USDA asks for the credit we give |
| [Open Food Facts](https://world.openfoodfacts.org/) | Packaged products sold in India | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), contents under [DbCL 1.0](https://opendatacommons.org/licenses/dbcl/1-0/), photos CC BY-SA | Credit, and offer a changed database under the same license |
| Indifit contributors | Corrections, new products, photos | Facts under ODbL 1.0, photos under CC BY-SA 4.0 | A client tells people so before they submit |

## Limits

- USDA measured food sold in the United States. The amounts are typical values, and an Indian variety can differ.
- Volunteers copy Open Food Facts from packs. A record can be wrong, incomplete or older than the recipe on sale. About half of the products sold in India have no nutrition.
- The import leaves out amounts that contradict each other. A missing amount is unknown, never zero.

## Not Used

- Indian Food Composition Tables 2017 (National Institute of Nutrition): the best data for Indian food, but copyrighted, with no open license.
- Indian Nutrient Databank: derived from those tables, with no license for the data that we could find.

Permission from the National Institute of Nutrition would allow a better source for fresh food.

## Import

The commands need the schema and the [API environment](./env.md). They add new records and refresh old ones. A product that a contributor corrected stays as it is, and a hidden one stays hidden.

```bash
server import fresh-foods
server import open-food-facts en.openfoodfacts.org.products.csv.gz
```

The first list is in the binary. For the second, download the [CSV export](https://world.openfoodfacts.org/data) of Open Food Facts. The import reads the file as it is and keeps the products sold in India.

## Share the Database

The ODbL asks whoever runs a public Indifit with Open Food Facts data to offer the resulting database. Write it to a file and publish that file under the ODbL 1.0, for example each month beside the site:

```bash
server export indifit-products.jsonl
```

The file has one public product per line. It has no accounts, submissions or reports.

## Refresh the Fresh Foods

Edit [fresh-foods.tsv](../packages/datasets/data/fresh-foods.tsv), download "SR Legacy" as JSON from [FoodData Central](https://fdc.nal.usda.gov/download-datasets) and run:

```bash
node packages/datasets/scripts/build-fresh-foods.mjs <download>.json
```
