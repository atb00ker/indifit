import { useQuery } from "@tanstack/react-query";
import { sourcesQuery } from "@web/api/routes/catalog";
import { PageTitle } from "@web/components/Layout/PageTitle";
import { SourceLink } from "@web/components/Product/ReportCard";
import { Badge } from "@web/components/Status/Badge";
import { Loaded } from "@web/components/Status/Loaded";
import type { Mark } from "@web/products/format";
import { useEffect } from "react";
import { useLocation } from "react-router-dom";

const LEVELS_URL =
  "https://assets.publishing.service.gov.uk/media/5a80cd03ed915d74e33fc7c5/FoP_Nutrition_labelling_UK_guidance.pdf";
const SHARES_URL =
  "https://www.fssai.gov.in/docs/food-law/regulations/Comp_Labelling_Display_Version_IX_04_12_2026.pdf";

/** Keep in step with `docs/nutrition-guidance.md`. */
const LEVELS = [
  ["Total Fat", "3 g", "17.5 g", "1.5 g", "8.75 g"],
  ["Saturated Fat", "1.5 g", "5 g", "0.75 g", "2.5 g"],
  ["Sugars", "5 g", "22.5 g", "2.5 g", "11.25 g"],
  ["Sodium", "120 mg", "600 mg", "120 mg", "300 mg"],
];

const MARKS: [Mark, string][] = [
  [
    { text: "Fail", tone: "fail" },
    "The source says that a tested sample broke a limit or a claim.",
  ],
  [
    { text: "Pass", tone: "pass" },
    "The source says that a tested sample was fine for what it tested.",
  ],
  [{ text: "Mixed", tone: "wait" }, "The source found both."],
  [{ text: "News", tone: "news" }, "A news item. It never counts as a test."],
  [{ text: "No Reports Yet", tone: "plain" }, "Nobody has added a test. This is not a pass."],
];

export default function SourcesPage() {
  const sources = useQuery(sourcesQuery);
  const { hash } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash]);

  return (
    <div className="page max-w-4xl space-y-8 pt-6">
      <PageTitle page="Data Sources And Guidance" />
      <h1 className="page-title">Data Sources And Guidance</h1>

      <section>
        <h2 className="mb-3 text-xl">Where The Data Comes From</h2>
        <div className="panel">
          <Loaded query={sources}>
            {(items) => (
              <ul className="divide-y divide-line">
                {items.map((source) => (
                  <li key={source.source} className="p-4">
                    <h3 className="text-base font-bold">
                      {source.url ? (
                        <SourceLink url={source.url}>{source.name}</SourceLink>
                      ) : (
                        source.name
                      )}
                    </h3>
                    <p className="mt-1">{source.credit}</p>
                    <p className="mt-1 text-sm">
                      <SourceLink url={source.licenseUrl}>{source.license}</SourceLink>
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Loaded>
        </div>
        <p className="mt-3 text-muted">
          Volunteers copy facts from packs, and recipes change. The pack in your hand is right when
          it differs. The amounts of fresh food are typical values.
        </p>
      </section>

      <section>
        <h2 className="mb-3 text-xl">What The Marks Mean</h2>
        <dl className="panel divide-y divide-line">
          {MARKS.map(([mark, meaning]) => (
            <div key={mark.text} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3">
              <dt className="w-32">
                <Badge {...mark} />
              </dt>
              <dd className="min-w-0 flex-1 basis-60">{meaning}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section id="levels" className="scroll-mt-20">
        <h2 className="mb-3 text-xl">How Levels Work</h2>
        <p>
          Packaged products get a low, medium or high level by the{" "}
          <SourceLink url={LEVELS_URL}>UK front-of-pack guidance</SourceLink>, because India has no
          such scheme in force. The table has the most that is low, and the amount above which a
          level is high.
        </p>
        <div className="panel mt-3 overflow-x-auto">
          <table className="w-full font-narrow">
            <thead className="text-sm text-muted">
              <tr>
                <th scope="col" className="p-3 text-left font-medium">
                  Nutrient
                </th>
                <th scope="col" className="p-3 text-right font-medium">
                  Low, 100 g
                </th>
                <th scope="col" className="p-3 text-right font-medium">
                  High, 100 g
                </th>
                <th scope="col" className="p-3 text-right font-medium">
                  Low, 100 ml
                </th>
                <th scope="col" className="p-3 text-right font-medium">
                  High, 100 ml
                </th>
              </tr>
            </thead>
            <tbody>
              {LEVELS.map(([nutrient, ...limits]) => (
                <tr key={nutrient} className="border-t border-line">
                  <th scope="row" className="p-3 text-left font-semibold">
                    {nutrient}
                  </th>
                  {limits.map((limit, column) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: the columns are fixed
                    <td key={column} className="p-3 text-right">
                      {limit}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3">
          The share of a day uses the references of{" "}
          <SourceLink url={SHARES_URL}>Indian labels</SourceLink> for an average adult, such as
          2,000 kcal and 2,000 mg sodium. Neither says that a product is healthy or safe for you.
        </p>
      </section>
    </div>
  );
}
