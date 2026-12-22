import { useQuery } from "@tanstack/react-query";
import { queueQuery } from "@web/api/routes/review";
import { Choice } from "@web/components/Form/Choice";
import { PageTitle } from "@web/components/Layout/PageTitle";
import { Badge } from "@web/components/Status/Badge";
import { Loaded } from "@web/components/Status/Loaded";
import { Empty } from "@web/components/Status/Notice";
import { Pages } from "@web/components/Status/Pages";
import { useFilters } from "@web/hooks/useFilters";
import { age, plural } from "@web/products/format";
import { subject, typeMark } from "@web/products/submission";
import { Detail } from "@web/routes/review/detail";

const STATUSES = [
  ["pending", "Waiting"],
  ["approved", "Approved"],
  ["rejected", "Rejected"],
  ["withdrawn", "Withdrawn"],
] as const;

export default function ReviewPage() {
  const filters = useFilters();
  const status = STATUSES.find(([value]) => value === filters.get("status"))?.[0] ?? "pending";
  const queue = useQuery(queueQuery(status, filters.page));
  const chosen = filters.get("item");
  // Wide screens show the first one beside the list. Phones start with the list.
  const items = queue.data?.items ?? [];
  const item = items.find(({ id }) => id === chosen) ?? items[0];
  const open = items.some(({ id }) => id === chosen);

  return (
    <div className="page pt-6">
      <PageTitle page="Review" />
      <div className="flex flex-wrap items-baseline gap-x-4">
        <h1 className="page-title">Review Queue</h1>
        {queue.data && status === "pending" ? (
          <p role="status" className="text-muted">
            {plural(queue.data.total, "submission")} waiting
          </p>
        ) : null}
      </div>
      <Choice
        label="Status"
        hideLabel
        className="my-4"
        options={STATUSES}
        value={status}
        onChange={(value) => filters.change({ status: value, item: "" })}
      />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,32rem)]">
        <section
          aria-label="Submissions"
          className={`panel overflow-clip ${open ? "max-lg:hidden" : ""}`}
        >
          <Loaded query={queue}>
            {({ total }) =>
              items.length === 0 ? (
                <Empty title={status === "pending" ? "Nothing Waits" : "Nothing Here"} />
              ) : (
                <>
                  <ul className="divide-y divide-line">
                    {items.map((entry) => (
                      <li key={entry.id}>
                        <button
                          type="button"
                          aria-current={entry.id === item?.id ? "true" : undefined}
                          onClick={() => filters.choose("item", entry.id)}
                          className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 border-l-3 border-transparent px-4 py-3 text-left hover:bg-raised sm:grid-cols-[7rem_minmax(0,1fr)_8rem_3.5rem] lg:aria-[current=true]:border-accent lg:aria-[current=true]:bg-news-soft"
                        >
                          <span>
                            <Badge {...typeMark(entry)} />
                          </span>
                          <span className="font-semibold break-words max-sm:order-last max-sm:col-span-2">
                            {subject(entry)}
                          </span>
                          <span className="truncate text-[0.9375rem] max-sm:order-last max-sm:col-span-2">
                            {entry.author?.name || "Deleted Account"}
                          </span>
                          <span className="text-right text-sm text-muted">
                            {age(entry.createdAt)}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                  <Pages page={filters.page} total={total} onChange={filters.goTo} />
                </>
              )
            }
          </Loaded>
        </section>
        {item ? (
          <div className={open ? "" : "max-lg:hidden"}>
            <Detail
              key={item.id}
              submission={item}
              onBack={() => filters.choose("item", "")}
              onDecided={() => filters.choose("item", "")}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
