import type { Submission } from "@indifit/contracts";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { mineQuery, withdraw } from "@web/api/routes/contributions";
import { Button, ButtonLink } from "@web/components/Button/Button";
import { ProductDialog } from "@web/components/Contribute/ProductDialog";
import { SentDialog } from "@web/components/Contribute/SentDialog";
import { ReasonDialog } from "@web/components/Dialog/ReasonDialog";
import { PageTitle } from "@web/components/Layout/PageTitle";
import { Badge } from "@web/components/Status/Badge";
import { Loaded } from "@web/components/Status/Loaded";
import { Empty } from "@web/components/Status/Notice";
import { Pages } from "@web/components/Status/Pages";
import { useFilters } from "@web/hooks/useFilters";
import { formatDay } from "@web/products/format";
import { statusMark, subject, typeMark } from "@web/products/submission";
import path, { addProductPath, productPath } from "@web/routes/path";
import { useState } from "react";
import { LuFileText, LuPlus } from "react-icons/lu";
import { Link, useSearchParams } from "react-router-dom";

function Row({ item, onWithdraw }: { item: Submission; onWithdraw: () => void }) {
  const title = subject(item);
  const linked = item.productId !== null && (item.productName || item.status === "approved");
  return (
    <li className="grid gap-x-4 gap-y-1.5 p-4 md:grid-cols-[7.5rem_minmax(0,1fr)_7rem_auto] md:items-center">
      <div>
        <Badge {...typeMark(item)} />
      </div>
      <div className="min-w-0">
        <h3 className="text-base font-bold break-words">
          {linked && item.productId ? (
            <Link to={productPath(item.productId)} className="hover:underline">
              {title}
            </Link>
          ) : (
            title
          )}
        </h3>
        <p className="text-sm text-muted">Sent {formatDay(item.createdAt)}</p>
        {item.note ? (
          <p className="mt-1 text-[0.9375rem]">The moderator wrote “{item.note}”</p>
        ) : null}
      </div>
      <div>
        <Badge {...statusMark(item)} />
      </div>
      <div className="md:w-28 md:text-right">
        {item.status === "pending" ? (
          <Button onClick={onWithdraw} aria-label={`Withdraw ${title}`}>
            Withdraw
          </Button>
        ) : null}
      </div>
    </li>
  );
}

export default function ContributePage() {
  const filters = useFilters();
  const [params, setParams] = useSearchParams();
  const [sent, setSent] = useState<Submission>();
  const [leaving, setLeaving] = useState<Submission>();
  const client = useQueryClient();
  const mine = useQuery(mineQuery(filters.page));
  const barcode = params.get("add");
  const closeForm = () => setParams({}, { replace: true });

  return (
    <div className="page pt-6">
      <PageTitle page="Contribute" />
      <h1 className="page-title">Contribute</h1>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <section className="panel p-4">
          <h2 className="text-xl">A Product Is Missing</h2>
          <p className="mt-1.5 mb-4 text-muted">
            Copy the facts from the pack, with a photo of its front.
          </p>
          <ButtonLink to={addProductPath()} variant="primary" icon={<LuPlus aria-hidden />}>
            Add Product
          </ButtonLink>
        </section>
        <section className="panel p-4">
          <h2 className="text-xl">A Test, A Mistake Or A Shop</h2>
          <p className="mt-1.5 mb-4 text-muted">
            Find the product first. Its page has Add A Report and Suggest A Fix.
          </p>
          <ButtonLink to={path.home} icon={<LuFileText aria-hidden />}>
            Find The Product
          </ButtonLink>
        </section>
      </div>

      <h2 className="mt-8 mb-3 text-xl">My Submissions</h2>
      <section aria-label="My Submissions" className="panel">
        <Loaded query={mine}>
          {({ items, total }) =>
            items.length === 0 ? (
              <Empty title="Nothing Sent Yet">
                <p>What you send appears here with the decision of a moderator.</p>
              </Empty>
            ) : (
              <>
                <ul className="divide-y divide-line">
                  {items.map((item) => (
                    <Row key={item.id} item={item} onWithdraw={() => setLeaving(item)} />
                  ))}
                </ul>
                <Pages page={filters.page} total={total} onChange={filters.goTo} />
              </>
            )
          }
        </Loaded>
      </section>

      {barcode !== null ? (
        <ProductDialog
          barcode={barcode}
          onClose={closeForm}
          onSent={(submission) => {
            closeForm();
            setSent(submission);
          }}
        />
      ) : null}
      {sent ? <SentDialog submission={sent} onClose={() => setSent(undefined)} /> : null}
      {leaving ? (
        <ReasonDialog
          title="Withdraw Submission"
          confirm="Withdraw"
          run={() => withdraw(leaving.id)}
          onDone={() => {
            void client.invalidateQueries({ queryKey: ["submissions"] });
            setLeaving(undefined);
          }}
          onClose={() => {
            // A moderator may have decided meanwhile.
            void client.invalidateQueries({ queryKey: ["submissions"] });
            setLeaving(undefined);
          }}
        >
          Nobody reviews {subject(leaving)} then. You can send it again later.
        </ReasonDialog>
      ) : null}
    </div>
  );
}
