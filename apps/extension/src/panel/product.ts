import type { MatchRequest, ProductSummary, Report } from "@indifit/contracts";

export function productTitle({ brand, name, quantity }: ProductSummary): string {
  const named = brand && !name.toLowerCase().startsWith(brand.toLowerCase());
  return [named ? `${brand} ${name}` : name, quantity].filter(Boolean).join(", ");
}

const SIZE = /(\d+(?:\.\d+)?)\s*(kg|gms?|g|ml|ltr|litres?|l)\b/gi;

/** The pack sizes in a text, in grams and millilitres. */
function sizes(text: string): string[] {
  return Array.from(text.matchAll(SIZE), ([, amount, unit = ""]) => {
    const name = unit.toLowerCase();
    const large = name === "kg" || name.startsWith("l");
    const basis = name.startsWith("k") || name.startsWith("g") ? "g" : "ml";
    return `${Math.round(Number(amount) * (large ? 1000 : 1))} ${basis}`;
  });
}

/** Why a product is among the guesses. */
export function guessReason(product: ProductSummary, page: MatchRequest): string {
  if (page.barcode && product.barcode) {
    return page.barcode === product.barcode ? "Barcode Matches" : "Barcode Differs";
  }
  const own = sizes(product.quantity ?? "");
  const shown = sizes(page.title ?? "");
  if (own.length === 0 || shown.length === 0) return "Name Matches, Size Unknown";
  return own.some((size) => shown.includes(size))
    ? "Name And Pack Size Match"
    : "Name Matches, Size Differs";
}

const VERDICTS = ["negative", "mixed", "positive", "neutral"];

/** Current reports, failed tests first and news last. */
export function currentReports(reports: Report[]): Report[] {
  const rank = ({ kind, verdict }: Report) =>
    kind === "news" ? VERDICTS.length : VERDICTS.indexOf(verdict);
  return reports
    .filter(({ outdated }) => outdated === null)
    .toSorted((a, b) => rank(a) - rank(b) || b.publishedOn.localeCompare(a.publishedOn));
}
