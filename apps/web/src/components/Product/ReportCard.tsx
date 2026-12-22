import type { Report } from "@indifit/contracts";
import { Badge } from "@web/components/Status/Badge";
import { formatDay, reportMark } from "@web/products/format";
import type { ReactNode } from "react";
import { LuExternalLink } from "react-icons/lu";

export function SourceLink({ url, children }: { url: string; children: ReactNode }) {
  return (
    <a href={url} target="_blank" rel="noreferrer" className="link inline-flex items-center gap-1">
      {children}
      <LuExternalLink aria-label="Opens another site" className="shrink-0" />
    </a>
  );
}

/** Who reported and when, and who tested when that is somebody else. */
export function reportOrigin(report: Report): string {
  const { publisher, testedBy } = report;
  const tester = testedBy && testedBy !== publisher ? `Tested by ${testedBy}` : "";
  return [publisher, tester, formatDay(report.publishedOn)].filter(Boolean).join(" · ");
}

export function ReportCard({ report, menu }: { report: Report; menu?: ReactNode }) {
  return (
    <article className={`panel p-4 ${report.outdated ? "border-dashed" : ""}`}>
      <div className="flex items-start gap-2">
        <Badge {...reportMark(report)} />
        <h3 className="min-w-0 flex-1 text-base font-bold">{report.title}</h3>
        {menu ? <div className="-mt-3 -mr-3">{menu}</div> : null}
      </div>
      <p className="mt-1.5 text-sm text-muted">{reportOrigin(report)}</p>
      <p className="mt-1.5 text-[0.9375rem]">{report.summary}</p>
      {report.sample ? (
        <p className="mt-1.5 text-sm text-muted">Tested sample: {report.sample}</p>
      ) : null}
      {report.outdated ? (
        <p className="mt-1.5 text-sm text-wait">Outdated. {report.outdated}</p>
      ) : null}
      <p className="mt-2 text-[0.9375rem]">
        <SourceLink url={report.url}>Read Original Report</SourceLink>
      </p>
    </article>
  );
}
