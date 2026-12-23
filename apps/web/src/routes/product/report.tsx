import type { ProductResponse, Report } from "@indifit/contracts";
import { Badge, Button, buttonClass, formatDay, label, reportMark, type Tone } from "@indifit/ui";
import { useQuery } from "@tanstack/react-query";
import { isMissing } from "@web/api/client";
import { productQuery } from "@web/api/routes/catalog";
import { useUser } from "@web/auth/session";
import { ButtonLink } from "@web/components/Button/ButtonLink";
import { PageTitle } from "@web/components/Layout/PageTitle";
import { Photo } from "@web/components/Product/Photo";
import { Loaded } from "@web/components/Status/Loaded";
import { DefaultLoading } from "@web/components/Suspense/DefaultLoading";
import { publicUrl } from "@web/config";
import NotFoundPage from "@web/routes/not-found/page";
import path, { problemPath, productPath, reportPath } from "@web/routes/path";
import { useState } from "react";
import { LuChevronLeft, LuExternalLink } from "react-icons/lu";
import { Link, useParams } from "react-router-dom";

const BORDER: Record<Tone, string> = {
  fail: "border-fail",
  pass: "border-pass",
  news: "border-news",
  wait: "border-wait",
  plain: "border-plain",
};

/** What the report is about, as far as its source says. */
function facts({ kind, publisher, testedBy, sample, publishedOn }: Report) {
  const rows: [string, string][] = [["Published By", publisher]];
  if (kind !== "news") rows.unshift(["Tested By", testedBy ?? publisher]);
  rows.push([kind === "news" ? "Date" : "Report Date", formatDay(publishedOn)]);
  if (kind !== "news") rows.push(["Tested Sample", sample ?? "Not Named By The Source"]);
  return rows;
}

function Share({ title, page }: { title: string; page: string }) {
  const [isCopied, setCopied] = useState(false);
  const share = async () => {
    const url = publicUrl(page);
    // Missing in the web view of Android and in some browsers.
    const { share: open } = navigator as Partial<Navigator>;
    if (open) {
      // Closing the sheet of the device is not a failure.
      await open.call(navigator, { title, url }).catch(() => undefined);
      return;
    }
    await navigator.clipboard.writeText(url);
    setCopied(true);
  };
  return (
    <Button className="flex-1" onClick={() => void share()}>
      <span role="status">{isCopied ? "Link Copied" : "Share"}</span>
    </Button>
  );
}

function ReportView({ product, report }: { product: ProductResponse; report: Report }) {
  const { details } = product;
  const mark = reportMark(report);
  const user = useUser();
  const mistake = problemPath(product.id);
  return (
    <div className="page max-w-2xl pt-3">
      <PageTitle page={report.title} />
      <Link
        to={productPath(product.id)}
        className="-ml-2 inline-flex min-h-11 items-center gap-1 font-semibold hover:underline"
      >
        <LuChevronLeft aria-hidden className="size-6" />
        Report
      </Link>
      <div className="mt-1 flex items-center gap-4">
        <Photo {...details} imageUrl={product.imageUrl} className="size-16 shrink-0" />
        <div className="min-w-0">
          <p className="font-bold">
            <Link to={productPath(product.id)} className="hover:underline">
              {details.name}
            </Link>
          </p>
          <p className="text-sm text-muted">
            {[details.brand ?? label(details.kind), details.quantity].filter(Boolean).join(" · ")}
          </p>
        </div>
      </div>

      <section className={`mt-4 rounded-lg border-3 bg-surface p-4 ${BORDER[mark.tone]}`}>
        <Badge {...mark} />
        <h1 className="mt-2.5 text-2xl break-words">{report.title}</h1>
        <p className="mt-1.5">{report.summary}</p>
        {report.outdated ? (
          <p className="mt-2 text-sm text-wait">Outdated. {report.outdated}</p>
        ) : null}
      </section>

      <dl className="panel mt-3 divide-y divide-line px-4 text-[0.9375rem]">
        {facts(report).map(([name, value]) => (
          <div key={name} className="flex justify-between gap-4 py-2.5">
            <dt className="shrink-0 text-muted">{name}</dt>
            <dd className="min-w-0 text-right font-semibold break-words">{value}</dd>
          </div>
        ))}
      </dl>
      {report.kind === "news" ? null : (
        <p className="mt-2 text-sm text-muted">
          The result covers only this sample and what the source looked for.
        </p>
      )}

      <a
        href={report.url}
        target="_blank"
        rel="noreferrer"
        className={buttonClass("primary", "mt-4 w-full")}
      >
        <LuExternalLink aria-hidden />
        Read Original Report
      </a>
      <div className="mt-2.5 flex gap-2.5">
        <ButtonLink
          to={user ? mistake : path.signIn}
          state={user ? undefined : { from: mistake }}
          className="flex-1"
        >
          Report A Mistake
        </ButtonLink>
        <Share title={report.title} page={reportPath(product.id, report.id)} />
      </div>
    </div>
  );
}

export default function ReportPage() {
  const { productId = "", reportId } = useParams();
  const product = useQuery(productQuery(productId));
  if (isMissing(product.error)) return <NotFoundPage subject="Product" />;
  return (
    <Loaded query={product} loading={<DefaultLoading />}>
      {(data) => {
        const report = data.reports.find(({ id }) => id === reportId);
        if (!report) return <NotFoundPage subject="Report" />;
        return <ReportView product={data} report={report} />;
      }}
    </Loaded>
  );
}
