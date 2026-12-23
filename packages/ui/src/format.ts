import type { Evidence, Nutrient, Nutrition, Report, Tally } from "@indifit/contracts";

/** A name for each code of the API whose words alone would read wrong. */
const NAMES: Record<string, string> = {
  "nuts-seeds": "Nuts And Seeds",
  "dairy-eggs": "Dairy And Eggs",
  "meat-fish": "Meat And Fish",
  "oils-fats": "Oils And Fats",
  "noodles-pasta": "Noodles And Pasta",
  "bakery-biscuits": "Bakery And Biscuits",
  "sauces-pickles": "Sauces And Pickles",
  carbohydrate: "Carbohydrate",
  fat: "Total Fat",
  fibre: "Dietary Fibre",
  "vitamin-b1": "Vitamin B1 (Thiamin)",
  "vitamin-b2": "Vitamin B2 (Riboflavin)",
  "vitamin-b3": "Vitamin B3 (Niacin)",
  amazon: "Amazon",
  bigbasket: "BigBasket",
  jiomart: "JioMart",
  usda: "USDA FoodData Central",
  "open-food-facts": "Open Food Facts",
  community: "Indifit Contributors",
  user: "Contributor",
  manager: "Moderator",
};

/** The name of a code in title case, for example of a category, a nutrient or a shop. */
export function label(code: string): string {
  return (
    NAMES[code] ??
    code
      .split("-")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ")
  );
}

const number = new Intl.NumberFormat("en-IN", { maximumSignificantDigits: 3 });
const large = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

export function formatNumber(value: number): string {
  return Math.abs(value) >= 100 ? large.format(value) : number.format(value);
}

/** An amount with its unit. One that is missing is unknown, never zero. */
export function formatAmount(value: number | undefined, unit: string): string {
  if (value === undefined) return "Unknown";
  return `${formatNumber(value)} ${unit === "ug" ? "µg" : unit}`;
}

export function amountOf(
  nutrition: Nutrition | null,
  nutrient: string,
  nutrients: Nutrient[]
): string {
  const unit = nutrients.find((known) => known.nutrient === nutrient)?.unit ?? "g";
  return formatAmount(nutrition?.amounts[nutrient], unit);
}

const day = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" });

/** A day or a moment, in the time zone of the device. */
export function formatDay(value: string): string {
  // A plain date is midnight in UTC, which is the day before in the Americas.
  return day.format(new Date(value.length === 10 ? `${value}T00:00` : value));
}

/** How long ago something happened, in one short word such as "3 h". */
export function age(value: string, now = Date.now()): string {
  const minutes = Math.max(0, Math.floor((now - Date.parse(value)) / 60_000));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? `${hours} h` : `${Math.floor(hours / 24)} d`;
}

export function plural(count: number, one: string, many = `${one}s`): string {
  return `${large.format(count)} ${count === 1 ? one : many}`;
}

export type Tone = "fail" | "pass" | "news" | "wait" | "plain";
export type Mark = { text: string; tone: Tone };

const total = (tally: Tally) => tally.positive + tally.negative + tally.mixed + tally.neutral;

/** What tests and news say about a product. Missing tests never look like a pass. */
export function evidenceMarks({ tests, news, outdated }: Evidence): Mark[] {
  const marks: Mark[] = [];
  const add = (count: number, tone: Tone, one: string, many?: string) => {
    if (count > 0) marks.push({ text: plural(count, one, many), tone });
  };
  add(tests.negative, "fail", "Failed Test");
  add(tests.positive, "pass", "Passed Test");
  add(tests.mixed, "wait", "Mixed Test");
  add(tests.neutral, "plain", "Test Without A Verdict", "Tests Without A Verdict");
  add(total(news), "news", "News Item");
  if (marks.length > 0) return marks;
  return [{ text: outdated > 0 ? "Only Outdated Reports" : "No Reports Yet", tone: "plain" }];
}

/** The mark of one report. News is never a pass or a failure. */
export function reportMark({ kind, verdict }: Pick<Report, "kind" | "verdict">): Mark {
  if (kind === "news") return { text: "News", tone: "news" };
  if (verdict === "negative") return { text: "Fail", tone: "fail" };
  if (verdict === "positive") return { text: "Pass", tone: "pass" };
  if (verdict === "mixed") return { text: "Mixed", tone: "wait" };
  return { text: "No Verdict", tone: "plain" };
}
