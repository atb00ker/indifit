import { Badge, reportMark, reportOrigin, SourceLink } from "@indifit/ui";
import { useQuery } from "@tanstack/react-query";
import { type ReportSearch, reportsQuery } from "@web/api/routes/catalog";
import { Choice } from "@web/components/Form/Choice";
import { PageTitle } from "@web/components/Layout/PageTitle";
import { Loaded } from "@web/components/Status/Loaded";
import { Empty } from "@web/components/Status/Notice";
import { Pages } from "@web/components/Status/Pages";
import { useFilters } from "@web/hooks/useFilters";
import { productPath, reportPath } from "@web/routes/path";
import { Link } from "react-router-dom";

const SHOW = [
  ["", "All"],
  ["fail", "Failed"],
  ["pass", "Passed"],
  ["mixed", "Mixed"],
  ["news", "News"],
] as const;
type Show = (typeof SHOW)[number][0];

const SEARCH: Record<Show, ReportSearch> = {
  "": {},
  fail: { kind: "test", verdict: "negative" },
  pass: { kind: "test", verdict: "positive" },
  mixed: { kind: "test", verdict: "mixed" },
  news: { kind: "news" },
};

export default function ReportsPage() {
  const filters = useFilters();
  const show = SHOW.find(([value]) => value === filters.get("show"))?.[0] ?? "";
  const reports = useQuery(reportsQuery(SEARCH[show], filters.page));
  return (
    <div className="page pt-6">
      <PageTitle page="Reports" />
      <h1 className="page-title">Reports</h1>
      <p className="mt-2 text-muted">
        Independent tests and news. Each result is the one its source gives.
      </p>
      <Choice
        label="Result"
        hideLabel
        className="my-4"
        options={SHOW}
        value={show}
        onChange={(value) => filters.change({ show: value })}
      />
      <section aria-label="Reports" aria-busy={reports.isFetching} className="panel">
        <Loaded query={reports}>
          {({ items, total }) =>
            items.length === 0 ? (
              <Empty title="No Reports">
                {show === "" ? (
                  <p>Open a product to add a test or news item about it.</p>
                ) : (
                  <p>Nothing with this result yet.</p>
                )}
              </Empty>
            ) : (
              <>
                <ul className="divide-y divide-line">
                  {items.map(({ report, productId, productName, productBrand }) => (
                    <li
                      key={report.id}
                      className="grid gap-x-4 gap-y-1 p-4 md:grid-cols-[5.5rem_minmax(0,1fr)_auto]"
                    >
                      <div>
                        <Badge {...reportMark(report)} />
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-base font-bold">
                          <Link to={reportPath(productId, report.id)} className="hover:underline">
                            {report.title}
                          </Link>
                        </h2>
                        <p className="mt-0.5">
                          <Link to={productPath(productId)} className="link">
                            {productName}
                          </Link>
                          {productBrand ? (
                            <span className="text-muted"> · {productBrand}</span>
                          ) : null}
                        </p>
                        <p className="mt-1 max-w-3xl text-[0.9375rem]">{report.summary}</p>
                        <p className="mt-1 text-sm text-muted">{reportOrigin(report)}</p>
                      </div>
                      <p className="text-[0.9375rem]">
                        <SourceLink url={report.url}>Original Report</SourceLink>
                      </p>
                    </li>
                  ))}
                </ul>
                <Pages page={filters.page} total={total} onChange={filters.goTo} />
              </>
            )
          }
        </Loaded>
      </section>
    </div>
  );
}
