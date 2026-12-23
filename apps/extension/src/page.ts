// What a shop page says about its product.

import type { MatchRequest } from "@indifit/contracts";

/** The server refuses longer titles. It counts bytes. */
const TITLE_BYTES = 500;
const BARCODE = /^(\d{8}|\d{12,14})$/;
/** The fields of schema.org that hold a barcode. */
const FIELDS = ["gtin", "gtin8", "gtin12", "gtin13", "gtin14"];
/** How shops print it among the details of a product. */
const PRINTED = /\bEAN(?:\s*Code)?\s*:?\s*(\d{8,14})\b/gi;

function collect(value: unknown, found: Set<string>): void {
  if (Array.isArray(value)) {
    for (const entry of value) collect(entry, found);
    return;
  }
  if (typeof value !== "object" || value === null) return;
  for (const [name, entry] of Object.entries(value)) {
    if (FIELDS.includes(name.toLowerCase())) found.add(String(entry).trim());
    else collect(entry, found);
  }
}

/** The barcodes in the structured data (JSON-LD) and the visible text of a page. */
export function barcodes(scripts: string[], text: string): Set<string> {
  const found = new Set<string>();
  for (const script of scripts) {
    try {
      collect(JSON.parse(script), found);
    } catch {
      // Shops publish broken structured data too.
    }
  }
  for (const [, code] of text.matchAll(PRINTED)) if (code) found.add(code);
  return new Set([...found].filter((code) => BARCODE.test(code)));
}

/**
 * The barcode of the page's product. A barcode confirms a match, so there is none when the page
 * names several, or when it was already there before the shop swapped the product in place.
 */
export function pageBarcode(found: Set<string>, stale: Set<string>): string | null {
  const [barcode, ...others] = found;
  return barcode && others.length === 0 && !stale.has(barcode) ? barcode : null;
}

export function shortTitle(text: string): string | null {
  const encoder = new TextEncoder();
  let title = text.replace(/\s+/g, " ").trim().slice(0, TITLE_BYTES);
  while (encoder.encode(title).length > TITLE_BYTES) title = title.slice(0, -1);
  return title || null;
}

export function readBarcodes(): Set<string> {
  const scripts = document.querySelectorAll('script[type="application/ld+json"]');
  return barcodes(
    Array.from(scripts, (script) => script.textContent ?? ""),
    // biome-ignore lint/performance/useDomNodeTextContent: only the text the shopper can see counts
    document.body.innerText
  );
}

export function readPage(url: string, stale: Set<string>): MatchRequest {
  const heading = document.querySelector("h1")?.textContent?.trim();
  return {
    url,
    title: shortTitle(heading || document.title),
    barcode: pageBarcode(readBarcodes(), stale),
  };
}
