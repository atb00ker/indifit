import type { Nutrient, ProductDetails } from "@indifit/contracts";
import { formatNumber, label } from "@web/products/format";

/** The product form. Text stays as typed until it is sent. */
export type Draft = {
  kind: string;
  category: string;
  name: string;
  brand: string;
  quantity: string;
  barcode: string;
  description: string;
  aliases: string;
  ingredients: string;
  allergens: string;
  basis: string;
  serving: string;
  amounts: Record<string, string>;
  photoId: string | null;
};

export const EMPTY_DRAFT: Draft = {
  kind: "packaged",
  category: "",
  name: "",
  brand: "",
  quantity: "",
  barcode: "",
  description: "",
  aliases: "",
  ingredients: "",
  allergens: "",
  basis: "g",
  serving: "",
  amounts: {},
  photoId: null,
};

export function toDraft(details: ProductDetails): Draft {
  const amounts = Object.entries(details.nutrition?.amounts ?? {});
  return {
    kind: details.kind,
    category: details.category,
    name: details.name,
    brand: details.brand ?? "",
    quantity: details.quantity ?? "",
    barcode: details.barcode ?? "",
    description: details.description ?? "",
    aliases: details.aliases.join(", "),
    ingredients: details.ingredients ?? "",
    allergens: details.allergens.join(", "),
    basis: details.nutrition?.basis ?? "g",
    serving: details.serving?.toString() ?? "",
    amounts: Object.fromEntries(amounts.map(([nutrient, amount]) => [nutrient, String(amount)])),
    photoId: details.photoId,
  };
}

export type FormErrors = Record<string, string>;

const optional = (text: string) => text.trim() || null;

function list(text: string): string[] {
  return text
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
}

/** A number as people type it. `undefined` for anything else. */
export function readNumber(text: string): number | undefined {
  const clean = text.trim();
  return /^\d+(\.\d+)?$|^\.\d+$/.test(clean) ? Number(clean) : undefined;
}

/** What the form sends, or the fields to correct. The server checks the rest. */
export function readDraft(draft: Draft): { details: ProductDetails } | { errors: FormErrors } {
  const errors: FormErrors = {};
  if (!draft.name.trim()) errors.name = "Enter the name of the product.";
  if (!draft.category) errors.category = "Choose a category.";

  const amounts: Record<string, number> = {};
  for (const [nutrient, text] of Object.entries(draft.amounts)) {
    // An empty field is unknown, so it is left out.
    if (!text.trim()) continue;
    const amount = readNumber(text);
    if (amount === undefined) errors[`amount.${nutrient}`] = "Enter a number.";
    else amounts[nutrient] = amount;
  }
  const serving = readNumber(draft.serving);
  if (draft.serving.trim() && serving === undefined) errors.serving = "Enter a number.";
  if (Object.keys(errors).length > 0) return { errors };

  const packaged = draft.kind === "packaged";
  const known = Object.keys(amounts).length > 0;
  return {
    details: {
      kind: draft.kind,
      category: draft.category,
      name: draft.name,
      brand: packaged ? optional(draft.brand) : null,
      quantity: optional(draft.quantity),
      barcode: packaged ? optional(draft.barcode) : null,
      description: optional(draft.description),
      aliases: list(draft.aliases),
      ingredients: optional(draft.ingredients),
      allergens: list(draft.allergens),
      nutrition: known ? { basis: draft.basis, amounts } : null,
      serving: serving ?? null,
      photoId: draft.photoId,
    },
  };
}

export type Difference = { field: string; before: string; after: string };

/** The fields of a product as text, with a missing one as an empty text. */
export function describe(details: ProductDetails, nutrients: Nutrient[]): [string, string][] {
  const { nutrition } = details;
  const unit = nutrition?.basis ?? "g";
  const rows: [string, string][] = [
    ["Name", details.name],
    ["Kind", label(details.kind)],
    ["Category", label(details.category)],
    ["Brand", details.brand ?? ""],
    ["Pack Size", details.quantity ?? ""],
    ["Barcode", details.barcode ?? ""],
    ["Description", details.description ?? ""],
    ["Other Names", details.aliases.join(", ")],
    ["Ingredients", details.ingredients ?? ""],
    ["Allergens", details.allergens.join(", ")],
    ["Serving", details.serving === null ? "" : `${formatNumber(details.serving)} ${unit}`],
    ["Amounts Are Per", nutrition ? `100 ${nutrition.basis}` : ""],
  ];
  for (const { nutrient, unit } of nutrients) {
    const amount = nutrition?.amounts[nutrient];
    // As it was typed, because rounding would hide a small correction.
    rows.push([label(nutrient), amount === undefined ? "" : `${amount} ${unit}`]);
  }
  return rows;
}

/** What changes between two versions of a product, photo aside. */
export function compare(
  before: ProductDetails,
  after: ProductDetails,
  nutrients: Nutrient[]
): Difference[] {
  const next = describe(after, nutrients);
  return describe(before, nutrients)
    .map(([field, text], index) => ({ field, before: text, after: next[index]?.[1] ?? "" }))
    .filter((row) => row.before !== row.after);
}
