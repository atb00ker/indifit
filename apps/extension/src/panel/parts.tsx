import { useLoad } from "@extension/panel/useLoad";
import { photoAddress, productAddress, readNutrients } from "@extension/server";
import type { Evidence, ProductSummary } from "@indifit/contracts";
import {
  Badges,
  type ButtonVariant,
  buttonClass,
  evidenceMarks,
  NutritionLabel,
  Picture,
} from "@indifit/ui";
import type { ReactNode } from "react";

type LinkProps = { url: string; variant?: ButtonVariant; children: ReactNode };

/** Opens a page in a new tab. */
export function PageLink({ url, variant, children }: LinkProps) {
  return (
    <a href={url} target="_blank" rel="noreferrer" className={buttonClass(variant, "flex-1")}>
      {children}
    </a>
  );
}

export function FullPage({ server, product }: { server: string; product: ProductSummary }) {
  return (
    <PageLink url={productAddress(server, product.id)} variant="primary">
      Open Full Page
    </PageLink>
  );
}

export function Photo({ server, product }: { server: string; product: ProductSummary }) {
  const { kind, photoId, imageUrl } = product;
  return (
    <Picture
      kind={kind}
      source={photoId ? photoAddress(server, photoId) : imageUrl}
      className="size-12 shrink-0"
    />
  );
}

export function Amounts({ server, product }: { server: string; product: ProductSummary }) {
  const { data: nutrients, error } = useLoad(server, () => readNutrients(server));
  if (!product.nutrition)
    return <p className="text-muted">Nobody has added nutrition facts yet.</p>;
  if (error) return <Problem>{error}</Problem>;
  if (!nutrients) return <Waiting />;
  return <NutritionLabel nutrition={product.nutrition} serving={null} nutrients={nutrients} />;
}

/** What tests and news say. No report is not a pass, and the panel says so. */
export function Standing({ evidence }: { evidence: Evidence }) {
  const isUntested = evidence.standing === "untested";
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
      <Badges marks={evidenceMarks(evidence)} />
      {isUntested ? "Not A Pass. No Current Test Is Known." : null}
    </div>
  );
}

export function Problem({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="rounded-md bg-fail-soft px-3 py-2.5 text-sm text-fail">
      {children}
    </p>
  );
}

export function Waiting() {
  return (
    <p role="status" className="animate-pulse text-muted">
      Loading
    </p>
  );
}
