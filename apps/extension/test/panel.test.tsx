import { Possible } from "@extension/panel/Possible";
import { currentReports, guessReason, productTitle } from "@extension/panel/product";
import type { ProductSummary, Report } from "@indifit/contracts";
import { expect, test } from "@rstest/core";
import { renderToStaticMarkup } from "react-dom/server";

const none = { positive: 0, negative: 0, mixed: 0, neutral: 0 };
const product: ProductSummary = {
  id: "0b0d1f3a-6c1a-4b43-9f5e-2d3c8c1f0a11",
  kind: "packaged",
  category: "noodles-pasta",
  name: "Hakka Noodles",
  brand: "Hilltop",
  quantity: "1.5 kg",
  barcode: "8901058000290",
  photoId: null,
  imageUrl: null,
  nutrition: null,
  source: "community",
  evidence: { standing: "untested", tests: none, news: none, outdated: 0 },
};
const page = { url: "https://blinkit.com/prn/x/prid/1", title: null, barcode: null };

test("names a product once with its brand and size", () => {
  expect(productTitle(product)).toBe("Hilltop Hakka Noodles, 1.5 kg");
  expect(productTitle({ ...product, name: "Hilltop Noodles", quantity: null })).toBe(
    "Hilltop Noodles"
  );
});

test("says why a product is a guess", () => {
  const reason = (title: string | null, barcode: string | null = null) =>
    guessReason(product, { ...page, title, barcode });
  expect(reason("Hilltop Hakka Noodles 1500g Pack")).toBe("Name And Pack Size Match");
  expect(reason("Hilltop Hakka Noodles, 600 g")).toBe("Name Matches, Size Differs");
  expect(reason("Hilltop Hakka Noodles")).toBe("Name Matches, Size Unknown");
  expect(reason(null, "4006381333931")).toBe("Barcode Differs");
});

test("never shows a guess as confirmed or picks one", () => {
  const html = renderToStaticMarkup(
    <Possible server="https://x.test" page={page} products={[product]} onRefuse={() => {}} />
  );
  expect(html).toContain("Possible Match, Not Confirmed");
  expect(html).not.toContain("checked=");
  expect(html).not.toContain("Open Full Page");
});

test("puts failed tests first, news last and leaves outdated reports out", () => {
  const report = (id: string, kind: string, verdict: string, outdated: string | null = null) =>
    ({ id, kind, verdict, outdated, publishedOn: "2026-11-01" }) as Report;
  const sorted = currentReports([
    report("news", "news", "negative"),
    report("pass", "test", "positive"),
    report("old", "test", "negative", "The recipe changed."),
    report("fail", "test", "negative"),
  ]);
  expect(sorted.map(({ id }) => id)).toEqual(["fail", "pass", "news"]);
});
