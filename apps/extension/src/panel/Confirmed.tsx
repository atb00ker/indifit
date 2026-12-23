import { reportCount } from "@extension/looked";
import { Amounts, FullPage, Photo, Problem, Standing, Waiting } from "@extension/panel/parts";
import { currentReports, productTitle } from "@extension/panel/product";
import { useLoad } from "@extension/panel/useLoad";
import { readProduct } from "@extension/server";
import type { MatchRequest, ProductSummary, Report } from "@indifit/contracts";
import { Badge, Button, evidenceMarks, reportMark, reportOrigin, SourceLink } from "@indifit/ui";
import { useState } from "react";

function ReportCard({ report }: { report: Report }) {
  return (
    <article className="panel p-3">
      <div className="flex items-start gap-2">
        <Badge {...reportMark(report)} />
        <h3 className="min-w-0 flex-1 text-base font-bold">{report.title}</h3>
      </div>
      <p className="mt-1 text-sm text-muted">{reportOrigin(report)}</p>
      <p className="mt-1">
        <SourceLink url={report.url}>Original Report</SourceLink>
      </p>
    </article>
  );
}

const sentence = new Intl.ListFormat("en-IN");

/** The other reports in one line, such as "Also 1 Passed Test And 1 News Item". */
function others({ evidence }: ProductSummary, { kind, verdict }: Report): string {
  const less = (tally: ProductSummary["evidence"]["tests"], isCounted: boolean) =>
    isCounted ? { ...tally, [verdict]: tally[verdict as keyof typeof tally] - 1 } : tally;
  const rest = {
    ...evidence,
    tests: less(evidence.tests, kind !== "news"),
    news: less(evidence.news, kind === "news"),
  };
  if (reportCount({ evidence: rest }) === 0) return "";
  const texts = evidenceMarks(rest).map(({ text }) => text);
  return `Also ${sentence.format(texts).replace(" and ", " And ")}`;
}

function Reports({ server, product }: { server: string; product: ProductSummary }) {
  const { data, error } = useLoad(product.id, () => readProduct(server, product.id));
  if (error) return <Problem>{error}</Problem>;
  if (!data) return <Waiting />;
  const [first] = currentReports(data.reports);
  if (!first) return null;
  const more = others(product, first);
  return (
    <>
      <ReportCard report={first} />
      {more ? <p className="text-sm text-muted">{more}</p> : null}
    </>
  );
}

type ConfirmedProps = { server: string; page: MatchRequest; product: ProductSummary };

/** The page certainly sells this product. */
export function Confirmed({ server, page, product }: ConfirmedProps) {
  const [isOpen, setOpen] = useState(false);
  const byBarcode = page.barcode !== null && page.barcode === product.barcode;
  return (
    <>
      <div className="flex items-center gap-3">
        <Photo server={server} product={product} />
        <div className="min-w-0">
          <h2 className="text-base">{productTitle(product)}</h2>
          <p className="mt-0.5 text-sm text-muted">
            {byBarcode ? "Matched By Barcode On This Page" : "Matched By A Reviewed Link"}
          </p>
        </div>
      </div>
      {reportCount(product) > 0 ? (
        <Reports server={server} product={product} />
      ) : (
        <Standing evidence={product.evidence} />
      )}
      {isOpen ? <Amounts server={server} product={product} /> : null}
      <div className="flex gap-2">
        <FullPage server={server} product={product} />
        <Button className="flex-1" aria-expanded={isOpen} onClick={() => setOpen(!isOpen)}>
          Nutrition
        </Button>
      </div>
    </>
  );
}
