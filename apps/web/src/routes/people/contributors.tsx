import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { errorMessage } from "@web/api/client";
import { contributorsQuery, setTrust } from "@web/api/routes/review";
import { Button } from "@web/components/Button/Button";
import { Badge } from "@web/components/Status/Badge";
import { Loaded } from "@web/components/Status/Loaded";
import { Alert, Empty } from "@web/components/Status/Notice";
import { Pages } from "@web/components/Status/Pages";
import type { useFilters } from "@web/hooks/useFilters";

/** Who contributes, with the history that helps to decide whom to trust. */
export function Contributors({ filters }: { filters: ReturnType<typeof useFilters> }) {
  const client = useQueryClient();
  const contributors = useQuery(contributorsQuery(filters.page));
  const trust = useMutation({
    mutationFn: ({ id, trusted }: { id: string; trusted: boolean }) => setTrust(id, trusted),
    onSuccess: () => client.invalidateQueries({ queryKey: ["contributors"] }),
  });
  return (
    <section aria-label="Contributors" className="space-y-3">
      <p className="text-muted">The changes of a trusted person are public without a review.</p>
      <Alert>{trust.isError ? errorMessage(trust.error) : null}</Alert>
      <div className="panel">
        <Loaded query={contributors}>
          {({ items, total }) =>
            items.length === 0 ? (
              <Empty title="Nobody Has Contributed Yet" />
            ) : (
              <>
                <ul className="divide-y divide-line">
                  {items.map(({ person, trusted, approved, rejected, pending }) => (
                    <li key={person.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 p-4">
                      <div className="min-w-0 flex-1 basis-52">
                        <h2 className="flex flex-wrap items-center gap-2 text-base">
                          {person.name}
                          {trusted ? <Badge text="Trusted" tone="pass" /> : null}
                        </h2>
                        <p className="text-sm text-muted">
                          {approved} approved, {rejected} rejected, {pending} waiting
                        </p>
                      </div>
                      <Button
                        aria-label={`${trusted ? "Stop Trusting" : "Make Trusted"} ${person.name}`}
                        disabled={trust.isPending}
                        onClick={() => trust.mutate({ id: person.id, trusted: !trusted })}
                      >
                        {trusted ? "Stop Trusting" : "Make Trusted"}
                      </Button>
                    </li>
                  ))}
                </ul>
                <Pages page={filters.page} total={total} onChange={filters.goTo} />
              </>
            )
          }
        </Loaded>
      </div>
    </section>
  );
}
