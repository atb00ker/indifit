import type { Report } from "@indifit/contracts";
import { formatDay } from "@ui/format";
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
