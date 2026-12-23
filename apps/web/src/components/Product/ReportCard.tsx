import type { Report } from "@indifit/contracts";
import { Badge, reportMark, reportOrigin, SourceLink } from "@indifit/ui";
import type { ReactNode } from "react";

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
