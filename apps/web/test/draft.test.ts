import type { Nutrient } from "@indifit/contracts";
import { expect, test } from "@rstest/core";
import { compare, EMPTY_DRAFT, readDraft, toDraft } from "@web/products/draft";

const NUTRIENTS: Nutrient[] = [
  { nutrient: "energy", unit: "kcal", isMacro: true },
  { nutrient: "sodium", unit: "mg", isMacro: true },
];
const DRAFT = { ...EMPTY_DRAFT, name: "Oats", category: "breakfast" };

function details(draft: typeof EMPTY_DRAFT) {
  const read = readDraft(draft);
  if ("errors" in read) throw new Error(JSON.stringify(read.errors));
  return read.details;
}

test("leaves an empty amount out and keeps a zero", () => {
  const { nutrition } = details({ ...DRAFT, amounts: { energy: " ", sodium: "0" } });
  expect(nutrition).toEqual({ basis: "g", amounts: { sodium: 0 } });
  expect(details({ ...DRAFT, amounts: { energy: "" } }).nutrition).toBeNull();
});

test("points at what is missing or not a number", () => {
  const read = readDraft({ ...EMPTY_DRAFT, amounts: { sodium: "1,200" }, serving: "a cup" });
  expect(Object.keys("errors" in read ? read.errors : {}).sort()).toEqual([
    "amount.sodium",
    "category",
    "name",
    "serving",
  ]);
});

test("sends no brand or barcode for a fresh food", () => {
  const draft = { ...DRAFT, kind: "fresh", brand: "Example", barcode: "8901058000290" };
  expect(details(draft)).toMatchObject({ brand: null, barcode: null });
});

test("reads a product back unchanged", () => {
  const product = details({
    ...DRAFT,
    brand: "Example",
    aliases: "Jai, Javi",
    allergens: "Gluten",
    amounts: { energy: "389.5" },
    serving: "40",
  });
  expect(details(toDraft(product))).toEqual(product);
  expect(compare(product, product, NUTRIENTS)).toEqual([]);
});

test("lists only what a correction changes", () => {
  const before = details({ ...DRAFT, amounts: { sodium: "1200" } });
  const after = details({ ...DRAFT, amounts: { sodium: "1250", energy: "440" } });
  expect(compare(before, after, NUTRIENTS)).toEqual([
    { field: "Energy", before: "", after: "440 kcal" },
    { field: "Sodium", before: "1200 mg", after: "1250 mg" },
  ]);
});
