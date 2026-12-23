import type { Report } from "@indifit/contracts";
import { Badge, reportMark, reportOrigin, SourceLink } from "@indifit/ui";
import { reportPath } from "@web/routes/path";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";

type ReportCardProps = { productId: string; report: Report; menu?: ReactNode };

export function ReportCard({ productId, report, menu }: ReportCardProps) {
  return (
    <article className={`panel p-4 ${report.outdated ? "border-dashed" : ""}`}>
      <div className="flex items-start gap-2">
        <Badge {...reportMark(report)} />
        <h3 className="min-w-0 flex-1 text-base font-bold">
          <Link to={reportPath(productId, report.id)} className="hover:underline">
            {report.title}
          </Link>
        </h3>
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
