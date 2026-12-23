# Indifit Extension

Shows tests, news and nutrition of the food on a product page of Amazon.in, BigBasket, Blinkit, Flipkart, JioMart or Zepto. [ADR-009](../../docs/adr/009-shop-extension.md) has the decisions behind it.

## Install

Take the `extensions` artifact of a [Code quality run](https://github.com/atb00ker/indifit/actions/workflows/code-quality.yml), or build it with `pnpm --filter @indifit/extension build`. The archives are not signed.

| Browser | Steps |
| --- | --- |
| Chrome 120 and newer | Unpack `indifit-chrome.zip`, open `chrome://extensions`, turn on Developer Mode and choose Load Unpacked |
| Firefox 140 and newer | Open `about:debugging#/runtime/this-firefox`, choose Load Temporary Add-on and pick `indifit-firefox.zip`. Firefox removes it when it closes, because the archive is not signed |

The settings open after the installation. Enter the address of an Indifit server.

## Layout

| Path | Responsibility |
| --- | --- |
| `src/shops.ts` | Which addresses are product pages, and what remains of them |
| `src/page.ts` | Title and barcode of a page |
| `src/content.ts` | Runs in the shop: tells the background about a product, shows the alert |
| `src/background.ts` | Asks the server, marks the icon, decides about the alert |
| `src/panel/` | The alert and the popup |
| `src/options.tsx` | The server and what leaves the browser |
| `scripts/pack.mjs` | The manifest and archive of each browser |

To add a shop, extend `src/shops.ts` here and `Listing` in `packages/core`.
