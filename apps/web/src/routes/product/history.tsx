import type { ProductDetails, ProductRevision } from "@indifit/contracts";
import { useQuery } from "@tanstack/react-query";
import { isMissing } from "@web/api/client";
import { nutrientsQuery, productQuery, revisionsQuery } from "@web/api/routes/catalog";
import { PageTitle } from "@web/components/Layout/PageTitle";
import { Changes } from "@web/components/Product/Changes";
import { Loaded } from "@web/components/Status/Loaded";
import { Empty } from "@web/components/Status/Notice";
import { formatDay } from "@web/products/format";
import NotFoundPage from "@web/routes/not-found/page";
import { productPath } from "@web/routes/path";
import { Link, useParams } from "react-router-dom";

/** Each earlier version with the one that replaced it, newest first. */
function steps(current: ProductDetails, revisions: ProductRevision[]) {
  return revisions.map((revision, index) => ({
    revision,
    next: revisions[index - 1]?.details ?? current,
  }));
}

export default function HistoryPage() {
  const { productId = "" } = useParams();
  const product = useQuery(productQuery(productId));
  const revisions = useQuery(revisionsQuery(productId));
  const { data: nutrients = [] } = useQuery(nutrientsQuery);
  if (isMissing(product.error)) return <NotFoundPage subject="Product" />;
  return (
    <div className="page max-w-4xl pt-3">
      <PageTitle page="History" />
      <Loaded query={product}>
        {({ id, details }) => (
          <>
            <Link to={productPath(id)} className="link text-sm">
              {details.name}
            </Link>
            <h1 className="page-title mt-2 mb-4">History</h1>
            <Loaded query={revisions}>
              {(earlier) =>
                earlier.length === 0 ? (
                  <div className="panel">
                    <Empty title="No Changes Yet">
                      <p>The facts are as they were first added.</p>
                    </Empty>
                  </div>
                ) : (
                  <ol className="space-y-4">
                    {steps(details, earlier).map(({ revision, next }) => (
                      <li key={revision.revision} className="panel p-4">
                        <h2 className="text-lg">{formatDay(revision.replacedAt)}</h2>
                        <p className="mt-1 mb-3 text-muted">{revision.reason}</p>
                        <Changes
                          before={revision.details}
                          after={next}
                          nutrients={nutrients}
                          heads={["Before", "After"]}
                        />
                      </li>
                    ))}
                  </ol>
                )
              }
            </Loaded>
          </>
        )}
      </Loaded>
    </div>
  );
}
