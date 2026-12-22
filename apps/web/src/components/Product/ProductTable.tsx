import type { Nutrient, ProductSummary } from "@indifit/contracts";
import { useQuery } from "@tanstack/react-query";
import { nutrientsQuery } from "@web/api/routes/catalog";
import { Photo } from "@web/components/Product/Photo";
import { Badges } from "@web/components/Status/Badge";
import { amountOf, evidenceMarks, label } from "@web/products/format";
import { productPath } from "@web/routes/path";
import { Link } from "react-router-dom";

/** The amounts to compare foods by. */
const COLUMNS = ["energy", "sodium", "sugars"];

const GRID =
  "grid grid-cols-[3.5rem_minmax(0,1fr)] gap-x-3.5 px-4 lg:grid-cols-[3.5rem_minmax(0,1fr)_repeat(3,6.25rem)_9rem]";

function Row({ product, nutrients }: { product: ProductSummary; nutrients: Nutrient[] }) {
  const about = [product.brand ?? label(product.category), product.quantity];
  const basis = product.nutrition?.basis ?? "g";
  return (
    <li
      className={`${GRID} relative items-center border-t border-line py-3 hover:bg-raised has-focus-visible:bg-raised`}
    >
      <Photo {...product} className="size-14 self-start" />
      <div className="min-w-0">
        <h3 className="text-base font-bold">
          {/* The link covers the row. */}
          <Link to={productPath(product.id)} className="after:absolute after:inset-0">
            {product.name}
          </Link>
        </h3>
        <p className="mt-0.5 text-sm text-muted">{about.filter(Boolean).join(" · ")}</p>
      </div>
      <dl className="col-start-2 mt-1 flex flex-wrap gap-x-4 font-narrow lg:contents">
        {COLUMNS.map((nutrient) => {
          const amount = amountOf(product.nutrition, nutrient, nutrients);
          return (
            <div key={nutrient} className="flex gap-1 lg:block">
              <dt className="text-sm text-muted lg:sr-only">{label(nutrient)}</dt>
              <dd
                className={
                  amount === "Unknown"
                    ? "text-sm text-muted lg:text-base"
                    : "font-semibold max-lg:text-sm"
                }
              >
                {amount}
                {amount !== "Unknown" && basis === "ml" ? (
                  <span className="font-normal text-muted"> /100 ml</span>
                ) : null}
              </dd>
            </div>
          );
        })}
      </dl>
      <div className="max-lg:col-start-2 max-lg:mt-2">
        <Badges marks={evidenceMarks(product.evidence)} />
      </div>
    </li>
  );
}

export function ProductTable({ products }: { products: ProductSummary[] }) {
  const { data: nutrients = [] } = useQuery(nutrientsQuery);
  return (
    <>
      <div
        aria-hidden
        className={`${GRID} border-t-2 border-ink py-2 text-sm whitespace-nowrap text-muted max-lg:hidden`}
      >
        <span className="col-start-2">Product</span>
        <span>Energy / 100 g</span>
        <span>Sodium / 100 g</span>
        <span>Sugars / 100 g</span>
        <span>Tests And News</span>
      </div>
      <ul className="max-lg:border-t-2 max-lg:border-ink">
        {products.map((product) => (
          <Row key={product.id} product={product} nutrients={nutrients} />
        ))}
      </ul>
    </>
  );
}
