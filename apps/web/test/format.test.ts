import type { Evidence } from "@indifit/contracts";
import { expect, test } from "@rstest/core";
import { age, evidenceMarks, formatAmount, label, reportMark } from "@web/products/format";

const NONE = { positive: 0, negative: 0, mixed: 0, neutral: 0 };

function evidence(values: Partial<Evidence>): Evidence {
  return { standing: "untested", tests: NONE, news: NONE, outdated: 0, ...values };
}

test("never shows a missing test as a pass", () => {
  expect(evidenceMarks(evidence({}))).toEqual([{ text: "No Reports Yet", tone: "plain" }]);
  expect(evidenceMarks(evidence({ outdated: 2 }))).toEqual([
    { text: "Only Outdated Reports", tone: "plain" },
  ]);
  const goodNews = evidence({ news: { ...NONE, positive: 1 } });
  expect(evidenceMarks(goodNews)).toEqual([{ text: "1 News Item", tone: "news" }]);
  expect(reportMark({ kind: "news", verdict: "positive" }).text).toBe("News");
});

test("shows failures before passes", () => {
  const both = evidence({ tests: { ...NONE, positive: 2, negative: 1 } });
  expect(evidenceMarks(both).map(({ text }) => text)).toEqual(["1 Failed Test", "2 Passed Tests"]);
});

test("tells an unknown amount from zero", () => {
  expect(formatAmount(undefined, "g")).toBe("Unknown");
  expect(formatAmount(0, "g")).toBe("0 g");
  expect(formatAmount(1028.6, "mg")).toBe("1,029 mg");
  expect(formatAmount(2.444, "ug")).toBe("2.44 µg");
});

test("names codes", () => {
  expect(label("saturated-fat")).toBe("Saturated Fat");
  expect(label("noodles-pasta")).toBe("Noodles And Pasta");
});

test("says how long something waits", () => {
  const now = Date.parse("2026-12-22T12:00:00Z");
  expect(age("2026-12-22T11:30:00Z", now)).toBe("30 min");
  expect(age("2026-12-22T09:00:00Z", now)).toBe("3 h");
  expect(age("2026-12-20T09:00:00Z", now)).toBe("2 d");
});
