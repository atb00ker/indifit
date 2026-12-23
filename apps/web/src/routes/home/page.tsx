import { Badge, Button, formatDay, label, plural, reportMark, SourceLink } from "@indifit/ui";
import { useQuery } from "@tanstack/react-query";
import { categoriesQuery, productsQuery, reportsQuery } from "@web/api/routes/catalog";
import { ButtonLink } from "@web/components/Button/ButtonLink";
import { Choice } from "@web/components/Form/Choice";
import { PageTitle } from "@web/components/Layout/PageTitle";
import { ProductTable } from "@web/components/Product/ProductTable";
import { Loaded } from "@web/components/Status/Loaded";
import { Empty } from "@web/components/Status/Notice";
import { Pages } from "@web/components/Status/Pages";
import { useFilters } from "@web/hooks/useFilters";
import path, { addProductPath, productPath, reportPath } from "@web/routes/path";
import { LuScanBarcode, LuSearch } from "react-icons/lu";
import { Link } from "react-router-dom";

const KINDS = [
  ["", "All"],
  ["packaged", "Packaged"],
  ["fresh", "Fresh"],
] as const;

const TESTS = [
  ["any", "Has Test Results"],
  ["failed", "Failed A Test"],
] as const;

const BARCODE = /^\d{8,14}$/;

function LatestReports() {
  const latest = useQuery(reportsQuery({}, 0, 4));
  return (
    <section aria-labelledby="latest" className="panel self-start px-4 pt-4 pb-2">
      <div className="flex items-baseline justify-between gap-2 pb-2.5">
        <h2 id="latest" className="text-xl">
          Latest Reports
        </h2>
        <Link to={path.reports} className="link text-sm">
          All Reports
        </Link>
      </div>
      <Loaded query={latest}>
        {({ items }) =>
          items.length === 0 ? (
            <p className="border-t border-line py-4 text-sm text-muted">
              Nobody has added a test or news item yet.
            </p>
          ) : (
            <ul>
              {items.map(({ report, productId, productName }) => (
                <li key={report.id} className="border-t border-line py-3 text-[0.9375rem]">
                  <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
                    <Badge {...reportMark(report)} />
                    {report.publisher} · {formatDay(report.publishedOn)}
                  </p>
                  <h3 className="mt-1.5 text-[0.9375rem] font-bold">
                    <Link to={productPath(productId)} className="hover:underline">
                      {productName}
                    </Link>
                  </h3>
                  <p className="mt-0.5">
                    <Link to={reportPath(productId, report.id)} className="hover:underline">
                      {report.title}
                    </Link>
                  </p>
                  <p className="mt-0.5 text-sm">
                    <SourceLink url={report.url}>Original Report</SourceLink>
                  </p>
                </li>
              ))}
            </ul>
          )
        }
      </Loaded>
    </section>
  );
}

function Filters({ filters }: { filters: ReturnType<typeof useFilters> }) {
  const { data: categories = [] } = useQuery(categoriesQuery);
  const tests = filters.get("tests");
  const category = filters.get("category");
  return (
    <div className="mt-3.5 flex flex-wrap gap-2">
      <Choice
        label="Kind"
        hideLabel
        options={KINDS}
        value={filters.get("kind") as (typeof KINDS)[number][0]}
        onChange={(kind) => filters.change({ kind })}
      />
      {TESTS.map(([value, text]) => (
        <button
          key={value}
          type="button"
          aria-pressed={tests === value}
          onClick={() => filters.change({ tests: tests === value ? "" : value })}
          className={`chip ${tests === value ? "chip-on" : ""}`}
        >
          {text}
        </button>
      ))}
      <select
        aria-label="Category"
        value={category}
        onChange={(event) => filters.change({ category: event.target.value })}
        className={`chip ${category ? "chip-on" : ""}`}
      >
        <option value="">Category</option>
        {categories
          .filter((entry) => entry.products > 0 || entry.category === category)
          .map((entry) => (
            <option key={entry.category} value={entry.category}>
              {label(entry.category)} ({entry.products})
            </option>
          ))}
      </select>
    </div>
  );
}

export default function HomePage() {
  const filters = useFilters();
  const query = filters.get("q");
  const search = {
    query,
    kind: filters.get("kind"),
    category: filters.get("category"),
    tests: filters.get("tests"),
  };
  const found = useQuery(productsQuery(search, filters.page));

  return (
    <>
      <PageTitle page={query ? `Search ${query}` : undefined} />
      <div className="border-b border-line bg-surface">
        <div className="page pt-6 pb-4">
          <h1 className="page-title">Find A Food</h1>
          <search>
            <form
              key={query}
              className="mt-3.5 flex flex-wrap gap-2.5"
              onSubmit={(event) => {
                event.preventDefault();
                const text = new FormData(event.currentTarget).get("q");
                filters.change({ q: String(text ?? "").trim() });
              }}
            >
              <label className="relative min-w-0 flex-1 basis-80">
                <span className="sr-only">Name, Brand Or Barcode</span>
                <LuSearch
                  aria-hidden
                  className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2"
                />
                <input
                  type="search"
                  name="q"
                  defaultValue={query}
                  placeholder="Name, brand or barcode"
                  autoComplete="off"
                  enterKeyHint="search"
                  className="h-13 w-full rounded-lg border-2 border-ink bg-surface pr-3 pl-12 text-lg placeholder:text-muted"
                />
              </label>
              <ButtonLink
                to={path.scan}
                icon={<LuScanBarcode aria-hidden className="size-5" />}
                className="max-md:hidden"
              >
                Scan Barcode
              </ButtonLink>
              <Button type="submit" variant="primary" className="px-5 max-sm:w-full">
                Search
              </Button>
            </form>
          </search>
          <Filters filters={filters} />
        </div>
      </div>

      <div className="page mt-4 grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_25rem]">
        <section aria-label="Products" aria-busy={found.isFetching} className="panel overflow-clip">
          <Loaded query={found}>
            {({ items, total }) =>
              items.length === 0 ? (
                <Empty title="No Product Found">
                  <p>Try fewer words, or add the product yourself.</p>
                  <ButtonLink
                    to={addProductPath(BARCODE.test(query) ? query : undefined)}
                    className="mt-4"
                  >
                    Add Product
                  </ButtonLink>
                </Empty>
              ) : (
                <>
                  <div className="flex flex-wrap items-baseline gap-x-2.5 px-4 pt-3.5 pb-3">
                    <h2 className="text-xl" aria-live="polite">
                      {plural(total, "Product")}
                    </h2>
                    <p className="text-sm text-muted">
                      Each pack size and recipe is its own product
                    </p>
                  </div>
                  <ProductTable products={items} />
                  <div className="border-t border-line empty:hidden">
                    <Pages page={filters.page} total={total} onChange={filters.goTo} />
                  </div>
                </>
              )
            }
          </Loaded>
        </section>
        <LatestReports />
      </div>
    </>
  );
}
