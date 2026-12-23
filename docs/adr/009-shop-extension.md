# ADR-009: Shop Extension

## Status

Accepted

## Context

Shoppers should learn about failed tests and news on the page of the product, in Chrome and in Firefox. An extension that runs in shops could see a lot: what people search, buy and pay. A wrong match could blame the wrong product.

## Decision

- **Only product pages leave the browser.** The extension recognizes the address of a product page itself. It sends that address without tracking parts, the title and the barcode to the server the person chose, and nothing from any other page.
- **The server decides about a match.** Only a barcode or a reviewed link confirms a product. The extension reads a barcode only when the page names exactly one, and drops one that was already there before the shop swapped the product in place.
- **It opens by itself only for a confirmed product with a current report or news item.** A possible match only marks the icon. Its panel shows no facts before the shopper picks a product.
- **Closing lasts** until the browser closes, for that product page.
- **One code base for both browsers** on Manifest V3. The alert and the popup are the same page of the extension, in a frame that the shop's scripts and styles cannot reach.
- **Few permissions**: storage, the pages of the supported shops, and the one server, which the browser asks the person about. The permission for the last server goes when another one is chosen.

## Consequences

### Positive

- The extension needs no account, and a server learns only which products people look at.
- Matching rules live in one place.

### Negative

- The server still sees the products a person opens, together with the IP address. Open Food Facts sees the IP address when a product has a photo there. The settings page says both.
- A shop that changes its addresses or its markup needs an update of the extension.

### Neutral

- Archives come from CI. Stores and signing are up to whoever publishes them.

## Alternatives Considered

| Alternative | Why rejected |
| --- | --- |
| Download the catalog and match in the browser | Private, but tens of thousands of products and their reports would need constant updates |
| Send each page and let the server ignore the rest | The server would see carts and searches |
| Draw the alert into the shop page | The shop's styles and scripts could change or read it |

## References

- [ADR-007: Reviewed Contributions](./007-reviewed-contributions.md)
- [ADR-008: One Address for Every Client](./008-one-address-for-every-client.md)
