import type { Nutrient, ProductDetails } from "@indifit/contracts";
import { compare } from "@web/products/draft";

/** What changes between two versions of a product, field by field. */
export function Changes({
  before,
  after,
  nutrients,
  heads = ["Published", "Proposed"],
}: {
  before: ProductDetails;
  after: ProductDetails;
  nutrients: Nutrient[];
  heads?: [string, string];
}) {
  const rows = compare(before, after, nutrients);
  if (rows.length === 0) {
    return <p className="text-sm text-muted">Only the photo changes.</p>;
  }
  return (
    <table className="w-full table-fixed text-[0.9375rem]">
      <thead className="text-sm text-muted">
        <tr>
          <th scope="col" className="w-[30%] pb-1.5 text-left font-normal">
            Field
          </th>
          {heads.map((head) => (
            <th key={head} scope="col" className="pb-1.5 pl-3 text-left font-normal">
              {head}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.field} className="border-t border-line align-top">
            <th scope="row" className="py-2 text-left font-normal">
              {row.field}
            </th>
            <td className="py-2 pl-3 break-words text-muted">
              {row.before ? <s>{row.before}</s> : "Unknown"}
            </td>
            <td className="py-2 pl-3 font-semibold break-words text-accent">
              {row.after || "Unknown"}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
