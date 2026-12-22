import { PAGE_SIZE } from "@web/api/routes/catalog";
import { Button } from "@web/components/Button/Button";
import { formatNumber } from "@web/products/format";

/** The server refuses to skip more entries. */
const OFFSET_MAX = 10_000;

/** The way to the other pages of a list. Nothing for a list of one page. */
export function Pages({
  page,
  total,
  onChange,
}: {
  page: number;
  total: number;
  onChange: (page: number) => void;
}) {
  const last = Math.min(Math.ceil(total / PAGE_SIZE) - 1, OFFSET_MAX / PAGE_SIZE);
  if (last < 1) return null;
  return (
    <nav aria-label="Pages" className="flex items-center justify-between gap-3 p-3">
      <Button disabled={page <= 0} onClick={() => onChange(page - 1)}>
        Previous
      </Button>
      <span className="text-sm text-muted">
        Page {formatNumber(page + 1)} of {formatNumber(last + 1)}
      </span>
      <Button disabled={page >= last} onClick={() => onChange(page + 1)}>
        Next
      </Button>
    </nav>
  );
}
