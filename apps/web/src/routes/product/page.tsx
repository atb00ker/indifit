import type { ProductResponse, Report, Submission } from "@indifit/contracts";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { isMissing } from "@web/api/client";
import { nutrientsQuery, productQuery, productsQuery } from "@web/api/routes/catalog";
import { mineQuery } from "@web/api/routes/contributions";
import { hideProduct, outdateReport, removeListing, retractReport } from "@web/api/routes/review";
import { fromHere } from "@web/auth/guards";
import { isModerator, useUser } from "@web/auth/session";
import { Button } from "@web/components/Button/Button";
import { LineDialog } from "@web/components/Contribute/LineDialog";
import { ProductDialog } from "@web/components/Contribute/ProductDialog";
import { ReportDialog } from "@web/components/Contribute/ReportDialog";
import { SentDialog } from "@web/components/Contribute/SentDialog";
import { ReasonDialog } from "@web/components/Dialog/ReasonDialog";
import { PageTitle } from "@web/components/Layout/PageTitle";
import { Menu } from "@web/components/Menu/Menu";
import { Levels } from "@web/components/Product/Levels";
import { NutritionLabel } from "@web/components/Product/NutritionLabel";
import { Photo } from "@web/components/Product/Photo";
import { ReportCard, SourceLink } from "@web/components/Product/ReportCard";
import { Badges } from "@web/components/Status/Badge";
import { Loaded } from "@web/components/Status/Loaded";
import { WaitNotice } from "@web/components/Status/Notice";
import { DefaultLoading } from "@web/components/Suspense/DefaultLoading";
import { evidenceMarks, formatDay, label, plural } from "@web/products/format";
import { splitIngredients } from "@web/products/ingredients";
import NotFoundPage from "@web/routes/not-found/page";
import path, { historyPath, productPath } from "@web/routes/path";
import { useState } from "react";
import { LuFileText } from "react-icons/lu";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";

/** The dialog that `?do=` opens, so that signing in first leads back to it. */
type Form = "report" | "fix" | "shop" | "problem";

type Decision =
  | { type: "hide" }
  | { type: "outdate" | "restore" | "retract"; report: Report }
  | { type: "unlink"; id: string; retailer: string };

function same(a: string | null, b: string | null): boolean {
  return a?.toLowerCase() === b?.toLowerCase();
}

/** The same product in other pack sizes. */
function Sizes({ product }: { product: ProductResponse }) {
  const { name, brand, kind, quantity } = product.details;
  const query = `${brand ?? ""} ${name}`;
  const { data } = useQuery({
    ...productsQuery({ query, kind }, 0, 20),
    enabled: brand !== null,
  });
  const others = (data?.items ?? []).filter(
    (other) =>
      other.id !== product.id &&
      other.quantity !== null &&
      same(other.name, name) &&
      same(other.brand, brand)
  );
  if (others.length === 0 || brand === null) return null;
  return (
    <nav aria-label="Pack Sizes" className="mt-2.5 flex flex-wrap items-center gap-2">
      <span className="text-sm text-muted">Pack Size</span>
      <span aria-current="page" className="chip chip-on">
        {quantity ?? "This Pack"}
      </span>
      {others.map((other) => (
        <Link key={other.id} to={productPath(other.id)} className="chip">
          {other.quantity}
        </Link>
      ))}
    </nav>
  );
}

/** The person's own changes that wait. Those of others stay private. */
function Waiting({ productId }: { productId: string }) {
  const user = useUser();
  const { data } = useQuery({ ...mineQuery(0, 50), enabled: user?.pending === false });
  const waiting = (data?.items ?? []).filter(
    (item) => item.status === "pending" && item.productId === productId
  ).length;
  if (waiting === 0) return null;
  return (
    <div className="mt-4">
      <WaitNotice label="Waiting For Review">
        {plural(waiting, "change")} from you {waiting === 1 ? "is" : "are"} not public yet.{" "}
        <Link to={path.contribute} className="link">
          My Submissions
        </Link>
      </WaitNotice>
    </div>
  );
}

function Ingredients({ product }: { product: ProductResponse }) {
  const { ingredients, allergens, kind } = product.details;
  const items = splitIngredients(ingredients ?? "");
  return (
    <section aria-labelledby="ingredients" className="panel p-4">
      <h2 id="ingredients" className="text-xl">
        Ingredients
      </h2>
      {items.length > 1 ? (
        <p className="mt-1 text-sm text-muted">In the order of the label, largest first</p>
      ) : null}
      {items.length > 0 ? (
        <ol className="mt-2">
          {items.map((item, position) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: a list can name an ingredient twice
            <li key={position} className="border-t border-line py-2.5 font-semibold">
              {item}
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-2 text-muted">
          {kind === "fresh" ? "A fresh food with nothing added." : "Not known yet."}
        </p>
      )}
      {allergens.length > 0 ? (
        <p className="border-t border-line pt-2.5">
          <strong className="font-semibold">Allergens</strong> {allergens.join(", ")}
        </p>
      ) : null}
    </section>
  );
}

function Nutrition({ product }: { product: ProductResponse }) {
  const nutrients = useQuery(nutrientsQuery);
  const { nutrition, serving } = product.details;
  if (!nutrition) {
    return (
      <section className="panel p-4">
        <h2 className="text-xl">Nutrition</h2>
        <p className="mt-2 text-muted">Not known yet. Unknown is not zero.</p>
      </section>
    );
  }
  return (
    <Loaded query={nutrients}>
      {(known) => (
        <div className="space-y-3">
          <NutritionLabel
            nutrition={nutrition}
            serving={serving}
            shares={product.guidance.dailyShares}
            nutrients={known}
          />
          <Levels product={product} nutrients={known} />
        </div>
      )}
    </Loaded>
  );
}

function Reports({
  product,
  onDecide,
}: {
  product: ProductResponse;
  onDecide?: (decision: Decision) => void;
}) {
  const { standing } = product.evidence;
  const current = product.reports.filter((report) => !report.outdated);
  const outdated = product.reports.filter((report) => report.outdated);
  const menu = (report: Report) =>
    onDecide ? (
      <Menu label={`Moderate ${report.title}`}>
        <button
          type="button"
          className="menu-item"
          onClick={() => onDecide({ type: report.outdated ? "restore" : "outdate", report })}
        >
          {report.outdated ? "Mark As Current" : "Mark As Outdated"}
        </button>
        <button
          type="button"
          className="menu-item text-fail"
          onClick={() => onDecide({ type: "retract", report })}
        >
          Remove Report
        </button>
      </Menu>
    ) : null;
  return (
    <section aria-labelledby="reports" className="space-y-3">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="reports" className="text-xl">
          Tests And News
        </h2>
        <Link to={historyPath(product.id)} className="link text-sm">
          History
        </Link>
      </div>
      {current.map((report) => (
        <ReportCard key={report.id} report={report} menu={menu(report)} />
      ))}
      {standing === "untested" ? (
        <div className="panel-dashed">
          <h3 className="text-base font-bold">No Test Found</h3>
          <p className="mt-1 text-sm text-muted">
            No report is not a pass. It means that nobody has added a test of this product yet.
          </p>
        </div>
      ) : (
        <p className="text-sm text-muted">
          A test covers only what its source looked for, in the sample it had.
        </p>
      )}
      {outdated.length > 0 ? (
        <details>
          <summary className="link inline-flex min-h-11 items-center text-sm">
            Outdated Reports ({outdated.length})
          </summary>
          <div className="mt-2 space-y-3">
            {outdated.map((report) => (
              <ReportCard key={report.id} report={report} menu={menu(report)} />
            ))}
          </div>
        </details>
      ) : null}
    </section>
  );
}

function Shops({
  product,
  onDecide,
}: {
  product: ProductResponse;
  onDecide?: (decision: Decision) => void;
}) {
  if (product.listings.length === 0) return null;
  return (
    <div>
      <h2 className="font-sans text-sm font-normal text-muted">Sold At</h2>
      <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
        {product.listings.map(({ id, retailer, url }) => (
          <li key={id} className="flex items-center gap-1">
            <SourceLink url={url}>{label(retailer)}</SourceLink>
            {onDecide ? (
              <button
                type="button"
                aria-label={`Remove The Link To ${label(retailer)}`}
                title="Remove Link"
                className="inline-flex size-8 items-center justify-center rounded text-fail hover:bg-active"
                onClick={() => onDecide({ type: "unlink", id, retailer })}
              >
                ×
              </button>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Origin({ product }: { product: ProductResponse }) {
  const { origin, correctedAt, updatedAt } = product;
  return (
    <p className="mt-6 text-sm text-muted">
      Facts from{" "}
      {origin.url ? (
        <SourceLink url={origin.url}>{label(origin.source)}</SourceLink>
      ) : (
        label(origin.source)
      )}
      {origin.updatedAt ? `, as of ${formatDay(origin.updatedAt)}` : ""}.{" "}
      {correctedAt
        ? `Corrected by contributors on ${formatDay(correctedAt)}.`
        : `Updated on ${formatDay(updatedAt)}.`}{" "}
      <Link to={path.sources} className="link">
        Credits And Licenses
      </Link>
    </p>
  );
}

function DecisionDialog({
  product,
  decision,
  onClose,
}: {
  product: ProductResponse;
  decision: Decision;
  onClose: () => void;
}) {
  const client = useQueryClient();
  const navigate = useNavigate();
  const done = () => {
    void client.invalidateQueries({ queryKey: ["products"] });
    void client.invalidateQueries({ queryKey: ["reports"] });
    onClose();
    if (decision.type === "hide") navigate(path.home);
  };
  const common = { onDone: done, onClose };
  switch (decision.type) {
    case "hide":
      return (
        <ReasonDialog
          {...common}
          title="Hide Product"
          confirm="Hide Product"
          reason="Reason"
          run={(reason) => hideProduct(product.id, reason)}
        >
          {product.details.name} leaves the catalog, and nobody finds it any more.
        </ReasonDialog>
      );
    case "outdate":
      return (
        <ReasonDialog
          {...common}
          title="Mark As Outdated"
          confirm="Mark As Outdated"
          reason="Reason, Shown With The Report"
          run={(reason) => outdateReport(decision.report.id, reason)}
        >
          The report stays visible but no longer counts, for example after a new recipe.
        </ReasonDialog>
      );
    case "restore":
      return (
        <ReasonDialog
          {...common}
          title="Mark As Current"
          confirm="Mark As Current"
          run={() => outdateReport(decision.report.id, null)}
        >
          {decision.report.title} counts again.
        </ReasonDialog>
      );
    case "retract":
      return (
        <ReasonDialog
          {...common}
          title="Remove Report"
          confirm="Remove Report"
          reason="Reason"
          run={(reason) => retractReport(decision.report.id, reason)}
        >
          {decision.report.title} is not shown or counted any more.
        </ReasonDialog>
      );
    default:
      return (
        <ReasonDialog
          {...common}
          title="Remove Shop Link"
          confirm="Remove Link"
          run={() => removeListing(decision.id)}
        >
          The page at {label(decision.retailer)} no longer leads to this product.
        </ReasonDialog>
      );
  }
}

function ProductView({ product }: { product: ProductResponse }) {
  const user = useUser();
  const location = useLocation();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [sent, setSent] = useState<Submission>();
  const [decision, setDecision] = useState<Decision>();
  const { details } = product;

  const wanted = params.get("do") as Form | null;
  const form = user && !user.pending ? wanted : null;
  const open = (next: Form) => {
    const search = `?do=${next}`;
    // Signing in leads back to the form.
    if (user) setParams({ do: next });
    else navigate(path.signIn, { state: fromHere({ ...location, search }) });
  };
  const close = () => setParams({}, { replace: true });
  const decide = isModerator(user) ? setDecision : undefined;
  const dialog = {
    onClose: close,
    onSent: (submission: Submission) => {
      close();
      setSent(submission);
    },
  };

  return (
    <div className="page pt-3">
      <PageTitle page={details.name} />
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <Link to={path.home} className="link">
          Search
        </Link>{" "}
        /{" "}
        <Link to={`${path.home}?category=${details.category}`} className="link">
          {label(details.category)}
        </Link>
      </nav>

      <div className="mt-3 grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-4 gap-y-4 sm:grid-cols-[11.25rem_minmax(0,1fr)] sm:gap-x-6 lg:grid-cols-[11.25rem_minmax(0,1fr)_21rem]">
        <Photo
          {...details}
          imageUrl={product.imageUrl}
          className="size-22 border border-line sm:size-45"
        />
        <div className="min-w-0">
          <h1 className="page-title break-words">{details.name}</h1>
          <p className="mt-1.5 text-muted">
            {[
              details.brand ?? label(details.kind),
              details.quantity,
              details.barcode ? `Barcode ${details.barcode}` : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <div className="max-sm:hidden">
            <Sizes product={product} />
          </div>
          <div className="mt-2.5">
            <Badges marks={evidenceMarks(product.evidence)} />
          </div>
          {details.description ? (
            <p className="mt-2.5 max-w-2xl text-[0.9375rem]">{details.description}</p>
          ) : null}
        </div>
        <div className="col-span-full space-y-3 lg:col-span-1">
          <div className="sm:hidden">
            <Sizes product={product} />
          </div>
          <Shops product={product} onDecide={decide} />
          <div className="flex flex-wrap items-center gap-2">
            <Button icon={<LuFileText aria-hidden />} onClick={() => open("report")}>
              Add A Report
            </Button>
            <Button onClick={() => open("fix")}>Suggest A Fix</Button>
            <Menu label="More Actions">
              <button type="button" className="menu-item" onClick={() => open("shop")}>
                Add A Shop Link
              </button>
              <button type="button" className="menu-item" onClick={() => open("problem")}>
                Report A Problem
              </button>
              {decide ? (
                <button
                  type="button"
                  className="menu-item text-fail"
                  onClick={() => decide({ type: "hide" })}
                >
                  Hide Product
                </button>
              ) : null}
            </Menu>
          </div>
        </div>
      </div>
      <Waiting productId={product.id} />

      <div className="mt-4 grid items-start gap-5 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <Ingredients product={product} />
        <Nutrition product={product} />
        <Reports product={product} onDecide={decide} />
      </div>
      <Origin product={product} />

      {form === "report" ? <ReportDialog product={product} {...dialog} /> : null}
      {form === "fix" ? <ProductDialog product={product} {...dialog} /> : null}
      {form === "shop" || form === "problem" ? (
        <LineDialog
          type={form === "shop" ? "listing" : "problem"}
          productId={product.id}
          productName={details.name}
          {...dialog}
        />
      ) : null}
      {sent ? <SentDialog submission={sent} onClose={() => setSent(undefined)} /> : null}
      {decision ? (
        <DecisionDialog
          product={product}
          decision={decision}
          onClose={() => setDecision(undefined)}
        />
      ) : null}
    </div>
  );
}

export default function ProductPage() {
  const { productId = "" } = useParams();
  const product = useQuery(productQuery(productId));
  if (isMissing(product.error)) return <NotFoundPage subject="Product" />;
  return (
    <Loaded query={product} loading={<DefaultLoading />}>
      {(data) => <ProductView key={data.id} product={data} />}
    </Loaded>
  );
}
