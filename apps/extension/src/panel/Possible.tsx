import { Amounts, FullPage, Photo, Standing } from "@extension/panel/parts";
import { guessReason, productTitle } from "@extension/panel/product";
import type { MatchRequest, ProductSummary } from "@indifit/contracts";
import { Badge, Button } from "@indifit/ui";
import { useState } from "react";
import { LuCheck } from "react-icons/lu";

type PossibleProps = {
  server: string;
  page: MatchRequest;
  products: ProductSummary[];
  onRefuse: () => void;
};

/** Products the page may sell. Nothing about them shows before the shopper picks one. */
export function Possible({ server, page, products, onRefuse }: PossibleProps) {
  const [picked, setPicked] = useState<ProductSummary>();
  return (
    <>
      <Badge text="Possible Match, Not Confirmed" tone="wait" />
      <p id="pick">
        {page.barcode
          ? "The Barcode Of This Page Confirms No Product."
          : "This Page Has No Barcode."}{" "}
        Pick The Product It Sells.
      </p>
      <div role="radiogroup" aria-labelledby="pick" className="space-y-2">
        {products.map((product) => (
          <label
            key={product.id}
            className="panel flex cursor-pointer items-center gap-3 p-2.5 hover:bg-raised has-checked:border-accent has-checked:bg-news-soft has-focus-visible:outline-2 has-focus-visible:outline-accent"
          >
            <input
              type="radio"
              name="product"
              className="sr-only"
              checked={picked?.id === product.id}
              onChange={() => setPicked(product)}
            />
            <Photo server={server} product={product} />
            <span className="min-w-0 flex-1">
              <strong className="block font-semibold">{productTitle(product)}</strong>
              <span className="block text-sm text-muted">{guessReason(product, page)}</span>
            </span>
            {picked?.id === product.id ? <LuCheck aria-hidden className="size-5" /> : null}
          </label>
        ))}
      </div>
      {picked ? (
        <>
          <Amounts server={server} product={picked} />
          <Standing evidence={picked.evidence} />
        </>
      ) : null}
      <div className="flex gap-2">
        {picked ? <FullPage server={server} product={picked} /> : null}
        <Button className="flex-1" onClick={onRefuse}>
          {products.length === 1 || picked ? "Not This Product" : "None Of These"}
        </Button>
      </div>
    </>
  );
}
