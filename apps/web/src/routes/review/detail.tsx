import type { Contributor, ProductDetails, Submission } from "@indifit/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { errorMessage } from "@web/api/client";
import { nutrientsQuery, productQuery, productsQuery } from "@web/api/routes/catalog";
import { approve, contributorsQuery, reject, setTrust } from "@web/api/routes/review";
import { isAdministrator, useUser } from "@web/auth/session";
import { Button } from "@web/components/Button/Button";
import { TextArea } from "@web/components/Form/Field";
import { Changes } from "@web/components/Product/Changes";
import { Photo, PreviewPhoto } from "@web/components/Product/Photo";
import { SourceLink } from "@web/components/Product/ReportCard";
import { Badge } from "@web/components/Status/Badge";
import { Loaded } from "@web/components/Status/Loaded";
import { Alert, WaitNotice } from "@web/components/Status/Notice";
import { describe } from "@web/products/draft";
import { formatDay, reportMark } from "@web/products/format";
import { statusMark, subject, typeMark } from "@web/products/submission";
import { productPath } from "@web/routes/path";
import { type ReactNode, useState } from "react";
import { LuArrowLeft, LuCheck } from "react-icons/lu";
import { Link } from "react-router-dom";

function Facts({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="text-[0.9375rem]">
      {rows.map(([name, value]) => (
        <div
          key={name}
          className="grid grid-cols-[30%_minmax(0,1fr)] gap-3 border-t border-line py-2"
        >
          <dt className="text-muted">{name}</dt>
          <dd className="break-words">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Products a new one may repeat. */
function Similar({ details }: { details: ProductDetails }) {
  const query = details.barcode ?? [details.brand, details.name].filter(Boolean).join(" ");
  const { data } = useQuery(productsQuery({ query }, 0, 4));
  const items = data?.items ?? [];
  if (items.length === 0) return null;
  return (
    <WaitNotice label="Possible Duplicates">
      <ul>
        {items.map((product) => (
          <li key={product.id}>
            <Link to={productPath(product.id)} target="_blank" className="link">
              {[product.brand, product.name, product.quantity].filter(Boolean).join(", ")}
            </Link>
          </li>
        ))}
      </ul>
    </WaitNotice>
  );
}

function NewProduct({ details, waits }: { details: ProductDetails; waits: boolean }) {
  const { data: nutrients = [] } = useQuery(nutrientsQuery);
  const rows = describe(details, nutrients).filter(([, value]) => value !== "");
  return (
    <>
      {details.photoId ? (
        <PreviewPhoto photoId={details.photoId} className="max-h-72 w-full border border-line" />
      ) : null}
      {waits ? <Similar details={details} /> : null}
      <Facts rows={rows} />
    </>
  );
}

type Correction = Extract<Submission["change"], { type: "correction" }>;

function CorrectionView({ change, waits }: { change: Correction; waits: boolean }) {
  const product = useQuery(productQuery(change.productId));
  const nutrients = useQuery(nutrientsQuery);
  const { details } = change;
  return (
    <>
      <blockquote className="rounded-md bg-raised p-3 text-[0.9375rem]">{change.reason}</blockquote>
      {waits ? (
        <Loaded query={product}>
          {(published) => (
            <>
              {published.revision !== change.revision ? (
                <Alert>
                  The product changed after this was written, so it cannot be approved. Reject it
                  and ask for a new one.
                </Alert>
              ) : null}
              <Loaded query={nutrients}>
                {(known) => (
                  <Changes before={published.details} after={details} nutrients={known} />
                )}
              </Loaded>
              {details.photoId !== published.details.photoId ? (
                <div className="grid grid-cols-2 gap-3 text-sm text-muted">
                  <figure>
                    <figcaption className="mb-1">Published Photo</figcaption>
                    <Photo
                      {...published.details}
                      imageUrl={published.imageUrl}
                      className="h-40 w-full"
                    />
                  </figure>
                  <figure>
                    <figcaption className="mb-1">Proposed Photo</figcaption>
                    {details.photoId ? (
                      <PreviewPhoto photoId={details.photoId} className="h-40 w-full" />
                    ) : (
                      "None"
                    )}
                  </figure>
                </div>
              ) : null}
            </>
          )}
        </Loaded>
      ) : (
        <NewProduct details={details} waits={false} />
      )}
    </>
  );
}

function ChangeView({ submission }: { submission: Submission }) {
  const { change } = submission;
  const waits = submission.status === "pending";
  switch (change.type) {
    case "product":
      return <NewProduct details={change.details} waits={waits} />;
    case "correction":
      return <CorrectionView change={change} waits={waits} />;
    case "report": {
      const { report } = change;
      return (
        <Facts
          rows={[
            [
              "Original",
              <SourceLink key="url" url={report.url}>
                {report.url}
              </SourceLink>,
            ],
            ["Result", <Badge key="result" {...reportMark(report)} />],
            ["Finding", report.title],
            ["Source Says", report.summary],
            ["Publisher", report.publisher],
            ["Tested By", report.testedBy ?? "Not a test"],
            ["Sample", report.sample ?? "Not stated"],
            ["Published On", formatDay(report.publishedOn)],
          ]}
        />
      );
    }
    case "listing":
      return (
        <Facts
          rows={[
            [
              "Shop Page",
              <SourceLink key="url" url={change.url}>
                {change.url}
              </SourceLink>,
            ],
          ]}
        />
      );
    default:
      return (
        <>
          <blockquote className="rounded-md bg-raised p-3 text-[0.9375rem]">
            {change.message}
          </blockquote>
          <p className="text-sm text-muted">
            Approving marks it as handled and changes nothing by itself. Fix it on the product page.
          </p>
        </>
      );
  }
}

/** The history of the author, which administrators see and decide on. */
function Trust({ contributor }: { contributor: Contributor }) {
  const client = useQueryClient();
  const { person, trusted, approved, rejected } = contributor;
  const change = useMutation({
    mutationFn: () => setTrust(person.id, !trusted),
    onSuccess: () => client.invalidateQueries({ queryKey: ["contributors"] }),
  });
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted">
          {approved} approved, {rejected} rejected
          {trusted ? ". Trusted, so changes are public at once." : ""}
        </p>
        <Button busy={change.isPending} onClick={() => change.mutate()}>
          {trusted ? "Stop Trusting" : "Make Trusted"}
        </Button>
      </div>
      <Alert>{change.isError ? errorMessage(change.error) : null}</Alert>
    </>
  );
}

function Decide({ submission, onDecided }: { submission: Submission; onDecided: () => void }) {
  const client = useQueryClient();
  const [note, setNote] = useState("");
  const [missing, setMissing] = useState(false);
  const decide = useMutation({
    mutationFn: (approved: boolean) =>
      approved ? approve(submission.id, note.trim() || null) : reject(submission.id, note.trim()),
    onSuccess: () => {
      for (const key of ["submissions", "products", "reports", "contributors"]) {
        void client.invalidateQueries({ queryKey: [key] });
      }
      onDecided();
    },
  });
  return (
    <form className="space-y-3" onSubmit={(event) => event.preventDefault()}>
      <TextArea
        label="Note To The Contributor, Needed To Reject"
        rows={2}
        maxLength={1000}
        value={note}
        error={missing ? "Say why, so that the contributor can do better." : undefined}
        onChange={(event) => {
          setNote(event.target.value);
          setMissing(false);
        }}
      />
      <Alert>{decide.isError ? errorMessage(decide.error) : null}</Alert>
      <div className="flex gap-2.5">
        <Button
          variant="primary"
          className="flex-1"
          icon={<LuCheck aria-hidden />}
          busy={decide.isPending}
          onClick={() => decide.mutate(true)}
        >
          Approve
        </Button>
        <Button
          variant="danger"
          className="flex-1"
          disabled={decide.isPending}
          onClick={() => {
            if (note.trim()) decide.mutate(false);
            else setMissing(true);
          }}
        >
          Reject
        </Button>
      </div>
    </form>
  );
}

export function Detail({
  submission,
  onBack,
  onDecided,
}: {
  submission: Submission;
  onBack: () => void;
  onDecided: () => void;
}) {
  const { data: people } = useQuery({
    ...contributorsQuery(0, 50),
    enabled: isAdministrator(useUser()),
  });
  const contributor = people?.items.find(({ person }) => person.id === submission.author?.id);
  const productId = submission.change.type === "product" ? null : submission.productId;
  return (
    <article aria-label={subject(submission)} className="panel space-y-4 p-4">
      <Button className="lg:hidden" icon={<LuArrowLeft aria-hidden />} onClick={onBack}>
        All Submissions
      </Button>
      <header>
        <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
          <Badge {...typeMark(submission)} />
          {submission.status === "pending" ? null : <Badge {...statusMark(submission)} />}
          {submission.author?.name || "Deleted Account"} · {formatDay(submission.createdAt)}
        </p>
        <h2 className="mt-2 text-xl break-words">
          {productId ? (
            <Link to={productPath(productId)} className="hover:underline">
              {subject(submission)}
            </Link>
          ) : (
            subject(submission)
          )}
        </h2>
      </header>
      <ChangeView submission={submission} />
      {submission.note ? <p>Note to the contributor “{submission.note}”</p> : null}
      {contributor ? (
        <div className="border-t border-line pt-3">
          <Trust contributor={contributor} />
        </div>
      ) : null}
      {submission.status === "pending" ? (
        <div className="border-t border-line pt-3">
          <Decide submission={submission} onDecided={onDecided} />
        </div>
      ) : null}
    </article>
  );
}
