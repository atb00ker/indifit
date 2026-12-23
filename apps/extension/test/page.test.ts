import { barcodes, pageBarcode, shortTitle } from "@extension/page";
import { expect, test } from "@rstest/core";

const NONE = new Set<string>();
const MAGGI = "8901058000290";

test("reads barcodes from structured data and printed details", () => {
  const graph = JSON.stringify({ "@graph": [{ "@type": "Product", offers: { gtin13: MAGGI } }] });
  expect(barcodes(["{broken", graph], "")).toEqual(new Set([MAGGI]));
  expect(barcodes([], `Shelf Life 9 months EAN Code: ${MAGGI} FSSAI 10012011000168`)).toEqual(
    new Set([MAGGI])
  );
  expect(barcodes(['{"gtin":"SKU-1","sku":"8901058000290"}'], "EAN 123456789")).toEqual(NONE);
});

test("trusts a barcode only when it is the one of this product", () => {
  expect(pageBarcode(new Set([MAGGI]), NONE)).toBe(MAGGI);
  expect(pageBarcode(NONE, NONE)).toBeNull();
  expect(pageBarcode(new Set([MAGGI, "4006381333931"]), NONE)).toBeNull();
  // The shop swapped the product and left the old structured data behind.
  expect(pageBarcode(new Set([MAGGI]), new Set([MAGGI]))).toBeNull();
});

test("shortens a title to what the server takes", () => {
  expect(shortTitle("  Maggi \n Noodles ")).toBe("Maggi Noodles");
  expect(shortTitle(" ")).toBeNull();
  expect(new TextEncoder().encode(shortTitle("मैगी ".repeat(200)) ?? "").length).toBeLessThanOrEqual(
    500
  );
});
