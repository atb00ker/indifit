import { Choice } from "@web/components/Form/Choice";
import { PageTitle } from "@web/components/Layout/PageTitle";
import { useFilters } from "@web/hooks/useFilters";
import { Accounts } from "@web/routes/people/accounts";
import { Contributors } from "@web/routes/people/contributors";

const VIEWS = [
  ["accounts", "Accounts"],
  ["contributors", "Contributors"],
] as const;

export default function PeoplePage() {
  const filters = useFilters();
  const view = filters.get("view") === "contributors" ? "contributors" : "accounts";
  return (
    <div className="page pt-6">
      <PageTitle page="People" />
      <h1 className="page-title">People</h1>
      <Choice
        label="View"
        hideLabel
        className="my-4"
        options={VIEWS}
        value={view}
        onChange={(value) => filters.change({ view: value })}
      />
      {view === "accounts" ? <Accounts filters={filters} /> : <Contributors filters={filters} />}
    </div>
  );
}
