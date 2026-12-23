# Requirement Coverage

Where each part of the [requirements](./requirements.md) stands. "Web" means that a person can do it in the web app. "Extension" means the [extension](../../apps/extension/README.md) for Chrome and Firefox, and "Android" the [app](../../apps/apk/README.md), which has all of the web app.

| Requirement | State | Where |
| --- | --- | --- |
| Search fresh and packaged food by name, other names, brand and barcode | Web | [#5](https://github.com/atb00ker/indifit/issues/5) |
| Photo, description, ingredients, macronutrients and micronutrients of a product | Web | [#5](https://github.com/atb00ker/indifit/issues/5) |
| Nutrition that ordinary shoppers understand | Web | [Nutrition guidance](../nutrition-guidance.md) |
| Variants stay apart | Web | One record for each brand, name and pack size. Barcodes are unique |
| Recognize a product by its photo | Deferred | No issue yet. Barcode and name come first |
| News and independent tests with the original link, passes and failures | Web | [#6](https://github.com/atb00ker/indifit/issues/6) |
| No report is not a pass | Web | A product without a test is `untested` |
| Links to shops | Web | [#6](https://github.com/atb00ker/indifit/issues/6): Amazon.in, BigBasket, Blinkit, Flipkart, JioMart, Zepto |
| Recognize the product of a shop page, and label an uncertain match | Extension | [ADR-009](../adr/009-shop-extension.md) |
| Popover on a shop page only when there is news | Extension | Only for a confirmed product with a current report or news item |
| Search on the web | Web | [#8](https://github.com/atb00ker/indifit/issues/8) |
| Search on Android | Android | [ADR-010](../adr/010-android-app.md) |
| Search on iOS | Waits for the owner | [#11](https://github.com/atb00ker/indifit/issues/11) |
| Seed from open data | Done | [Data sources](../data-sources.md) |
| People submit items, photos, nutrition facts and reports | Web | [#7](https://github.com/atb00ker/indifit/issues/7) |
| Review before publication, trusted contributors by their history | Web | [ADR-007](../adr/007-reviewed-contributions.md) |
| Conflicting sources, changed recipes and corrections | Web | [ADR-007](../adr/007-reviewed-contributions.md) |
| MIT license | Done | [License](../../LICENSE) |

The first check of "What to validate" (find a product, read its nutrients and a source-linked test) and the last one (a submission stays unpublished until approved) run in the [API tests](../../apps/api/src/routes/tests.rs). A shopping page was tried in Chromium with sample pages. Nobody has tried the extension in the real shops or in Firefox yet.
