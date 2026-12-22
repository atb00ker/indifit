import type { Nutrient } from "@indifit/contracts";
import { expect, test } from "@rstest/core";
import { NutritionLabel } from "@web/components/Product/NutritionLabel";
import { renderToStaticMarkup } from "react-dom/server";

const NUTRIENTS: Nutrient[] = [
  { nutrient: "energy", unit: "kcal", isMacro: true },
  { nutrient: "trans-fat", unit: "g", isMacro: true },
  { nutrient: "sodium", unit: "mg", isMacro: true },
  { nutrient: "iron", unit: "mg", isMacro: false },
];

function render(serving: number | null): string {
  return renderToStaticMarkup(
    <NutritionLabel
      nutrition={{ basis: "g", amounts: { sodium: 1200, iron: 2 } }}
      serving={serving}
      shares={[{ nutrient: "sodium", reference: 2000, percent: 60, servingPercent: 42 }]}
      nutrients={NUTRIENTS}
    />
  );
}

test("says unknown for an expected amount and skips a rare one", () => {
  const label = render(null);
  expect(label).toContain("Unknown");
  expect(label).not.toContain("Trans Fat");
  expect(label).toContain("Vitamins And Minerals (1)");
  expect(label).toContain("60%");
  expect(label).not.toContain("Per Serving");
});

test("counts one serving", () => {
  const label = render(70);
  expect(label).toContain("840 mg");
  expect(label).toContain("42%");
});
