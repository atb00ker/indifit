# ADR-006: Open Food Data

## Status

Accepted

## Context

A useful catalog needs thousands of products on the first day, and the project may only use data it has the right to publish. The best tables for Indian food are not open. Open sources differ in license and quality, and records of the same product change in all of them.

## Decision

- Fresh food comes from USDA FoodData Central, as a short list chosen by hand with Indian names. Packaged food comes from Open Food Facts. [Data sources](../data-sources.md) has the licenses.
- A data source is a reader that turns a file into records. The server imports them with a command, never over the network by itself.
- A record keeps its source and the source's own number. An import refreshes a record until a contributor corrects it. After that, the correction wins.
- A product is one brand, name and pack size, with a unique barcode. A shop page or a test result therefore never applies to another variant.
- An amount that is missing or contradicts another one is unknown.
- The operator can export the catalog, as the ODbL requires.

## Consequences

### Positive

- The catalog starts with about 22,900 products, and an import takes seconds.
- Every fact leads to its source.

### Negative

- USDA values describe American samples.
- A corrected product no longer gets updates from its source.

### Neutral

- Data and photos of Open Food Facts keep their share-alike license, apart from the MIT license of the code.

## Alternatives Considered

| Alternative | Why rejected |
| --- | --- |
| Indian Food Composition Tables 2017 | Copyrighted, no open license |
| Ask the Open Food Facts API on each search | Slow, limited in rate, and tells another server what people look for |
| Copy product data from shops | No right to it |

## References

- [Data sources](../data-sources.md)
- [Nutrition guidance](../nutrition-guidance.md)
