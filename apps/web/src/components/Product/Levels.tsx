import type { Nutrient, ProductResponse } from "@indifit/contracts";
import { Badge } from "@web/components/Status/Badge";
import { amountOf, formatNumber, label, type Tone } from "@web/products/format";
import path from "@web/routes/path";
import { Link } from "react-router-dom";

const TONE: Record<string, Tone> = { high: "fail", medium: "wait", low: "pass" };
const ORDER = ["high", "medium", "low"];

/** Which amounts are high, in plain words. Nothing for a food without levels. */
export function Levels({
  product,
  nutrients,
}: {
  product: ProductResponse;
  nutrients: Nutrient[];
}) {
  const { levels, dailyShares } = product.guidance;
  const { nutrition } = product.details;
  if (levels.length === 0 || !nutrition) return null;
  const sorted = levels.toSorted((a, b) => ORDER.indexOf(a.level) - ORDER.indexOf(b.level));
  return (
    <section aria-label="Levels" className="panel space-y-2.5 p-4 text-[0.9375rem]">
      <ul className="space-y-2.5">
        {sorted.map(({ nutrient, level }) => {
          const share = dailyShares.find((entry) => entry.nutrient === nutrient);
          const amount = amountOf(nutrition, nutrient, nutrients);
          return (
            <li key={nutrient} className="flex items-start gap-2.5">
              <span className="w-[4.5rem] shrink-0">
                <Badge text={label(level)} tone={TONE[level] ?? "plain"} />
              </span>
              <span>
                <strong className="font-semibold">{label(nutrient)}</strong>, {amount} in 100{" "}
                {nutrition.basis}
                {share ? ` or ${formatNumber(share.percent)}% of a day's reference` : ""}.
              </span>
            </li>
          );
        })}
      </ul>
      <p className="text-sm">
        <Link to={`${path.sources}#levels`} className="link">
          How Levels Work
        </Link>
      </p>
    </section>
  );
}
