import type { DailyShare, Guidance, Nutrient, Nutrition } from "@indifit/contracts";
import { formatAmount, formatNumber, label } from "@ui/format";

/** Shown even when the amount is unknown, because every label should have them. */
const EXPECTED = new Set([
  "energy",
  "protein",
  "carbohydrate",
  "sugars",
  "fat",
  "saturated-fat",
  "sodium",
]);

/** Parts of the nutrient above them. */
const PARTS = new Set([
  "sugars",
  "added-sugars",
  "saturated-fat",
  "trans-fat",
  "monounsaturated-fat",
  "polyunsaturated-fat",
]);

type NutritionLabelProps = {
  nutrition: Nutrition;
  serving: number | null;
  /** Leave them out where there is no room for another column. */
  shares?: Guidance["dailyShares"];
  nutrients: Nutrient[];
};

type RowProps = {
  nutrient: Nutrient;
  amount: number | undefined;
  serving: number | null;
  share: DailyShare | undefined;
  hasShares: boolean;
};

function Row({ nutrient: { nutrient, unit }, amount, serving, share, hasShares }: RowProps) {
  const percent = serving === null ? share?.percent : share?.servingPercent;
  const part = PARTS.has(nutrient);
  const cell = `py-1.5 pl-2 text-right whitespace-nowrap tabular-nums ${amount === undefined ? "font-normal text-muted" : ""}`;
  const served = amount === undefined ? undefined : (amount * (serving ?? 0)) / 100;
  return (
    <tr className={part ? "border-t border-control" : "border-t-2 border-ink font-semibold"}>
      <th scope="row" className={`py-1.5 pr-2 text-left ${part ? "pl-3.5 font-normal" : ""}`}>
        {nutrient === "sugars" ? "Of Which Sugars" : label(nutrient)}
      </th>
      <td className={cell}>{formatAmount(amount, unit)}</td>
      {serving === null ? null : <td className={cell}>{formatAmount(served, unit)}</td>}
      {hasShares ? (
        <td className={cell}>{typeof percent === "number" ? `${formatNumber(percent)}%` : ""}</td>
      ) : null}
    </tr>
  );
}

/** The nutrition table in the look of the one on a pack. */
export function NutritionLabel({ nutrition, serving, shares, nutrients }: NutritionLabelProps) {
  const { basis, amounts } = nutrition;
  const known = nutrients.filter(
    ({ nutrient }) => EXPECTED.has(nutrient) || amounts[nutrient] !== undefined
  );
  const main = known.filter(({ isMacro }) => isMacro);
  const others = known.filter(({ isMacro }) => !isMacro);

  const row = (nutrient: Nutrient) => (
    <Row
      key={nutrient.nutrient}
      nutrient={nutrient}
      amount={amounts[nutrient.nutrient]}
      serving={serving}
      hasShares={shares !== undefined}
      share={shares?.find((entry) => entry.nutrient === nutrient.nutrient)}
    />
  );

  const head = (
    <tr className="text-sm">
      <th scope="col" className="py-1.5 text-left font-semibold">
        Amount
      </th>
      <th scope="col" className="py-1.5 pl-2 text-right font-semibold">
        Per <span className="whitespace-nowrap">100 {basis}</span>
      </th>
      {serving === null ? null : (
        <th scope="col" className="py-1.5 pl-2 text-right font-semibold">
          Per Serving,{" "}
          <span className="whitespace-nowrap">
            {formatNumber(serving)} {basis}
          </span>
        </th>
      )}
      {shares ? (
        <th scope="col" className="py-1.5 pl-2 text-right font-semibold">
          <abbr title="Share of a day's reference for an average adult" className="no-underline">
            % Of Day
          </abbr>
        </th>
      ) : null}
    </tr>
  );

  return (
    <section
      aria-labelledby="nutrition"
      className="border-3 border-ink bg-surface px-3 pt-2 pb-2 font-narrow"
    >
      <h2 id="nutrition" className="border-b-8 border-ink pb-1 text-[1.75rem] font-bold">
        Nutrition
      </h2>
      <table className="w-full border-collapse">
        <thead>{head}</thead>
        <tbody>{main.map(row)}</tbody>
      </table>
      {others.length > 0 ? (
        <details className="border-t-8 border-ink">
          <summary className="min-h-10 py-2 font-semibold">
            Vitamins And Minerals ({others.length})
          </summary>
          <table className="w-full border-collapse">
            <thead className="sr-only">{head}</thead>
            <tbody>{others.map(row)}</tbody>
          </table>
        </details>
      ) : null}
    </section>
  );
}
