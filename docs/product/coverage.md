# Requirement Coverage

Where each part of the [requirements](./requirements.md) stands. "Server" means that the API does it and a client can use it.

| Requirement | State | Where |
| --- | --- | --- |
| Search fresh and packaged food by name, other names, brand and barcode | Server | [#5](https://github.com/atb00ker/indifit/issues/5) |
| Photo, description, ingredients, macronutrients and micronutrients of a product | Server | [#5](https://github.com/atb00ker/indifit/issues/5) |
| Nutrition that ordinary shoppers understand | Server | [Nutrition guidance](../nutrition-guidance.md) |
| Variants stay apart | Server | One record for each brand, name and pack size. Barcodes are unique |
| Recognize a product by its photo | Deferred | No issue yet. Barcode and name come first |
| News and independent tests with the original link, passes and failures | Server | [#6](https://github.com/atb00ker/indifit/issues/6) |
| No report is not a pass | Server | A product without a test is `untested` |
| Links to shops | Server | [#6](https://github.com/atb00ker/indifit/issues/6): Amazon.in, BigBasket, Blinkit, Flipkart, JioMart, Zepto |
| Recognize the product of a shop page, and label an uncertain match | Server | [#9](https://github.com/atb00ker/indifit/issues/9) needs the extension itself |
| Popover on a shop page only when there is news | Open | [#9](https://github.com/atb00ker/indifit/issues/9) |
| Search on the web | Open | [#8](https://github.com/atb00ker/indifit/issues/8) |
| Search on Android | Open | [#10](https://github.com/atb00ker/indifit/issues/10) |
| Search on iOS | Waits for the owner | [#11](https://github.com/atb00ker/indifit/issues/11) |
| Seed from open data | Server | [Data sources](../data-sources.md) |
| People submit items, photos, nutrition facts and reports | Server | [#7](https://github.com/atb00ker/indifit/issues/7) |
| Review before publication, trusted contributors by their history | Server | [ADR-007](../adr/007-reviewed-contributions.md) |
| Conflicting sources, changed recipes and corrections | Server | [ADR-007](../adr/007-reviewed-contributions.md) |
| MIT license | Done | [License](../../LICENSE) |

The first check of "What to validate" (find a product, read its nutrients and a source-linked test) and the last one (a submission stays unpublished until approved) run in the [API tests](../../apps/api/src/routes/tests.rs). The shopping page needs [#9](https://github.com/atb00ker/indifit/issues/9).
