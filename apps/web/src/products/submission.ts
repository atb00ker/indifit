import type { Submission } from "@indifit/contracts";
import type { Mark } from "@web/products/format";

const TYPES: Record<Submission["change"]["type"], Mark> = {
  product: { text: "New Product", tone: "plain" },
  correction: { text: "Correction", tone: "plain" },
  report: { text: "Report", tone: "news" },
  listing: { text: "Shop Link", tone: "plain" },
  problem: { text: "Problem", tone: "wait" },
};

export function typeMark({ change }: Submission): Mark {
  return TYPES[change.type];
}

const STATUSES: Record<string, Mark> = {
  pending: { text: "Waiting", tone: "wait" },
  approved: { text: "Approved", tone: "pass" },
  rejected: { text: "Rejected", tone: "fail" },
  withdrawn: { text: "Withdrawn", tone: "plain" },
};

export function statusMark({ status, automatic }: Submission): Mark {
  if (status === "approved" && automatic) return { text: "Published", tone: "pass" };
  return STATUSES[status] ?? { text: status, tone: "plain" };
}

/** What a submission is about, in one line. */
export function subject({ change, productName }: Submission): string {
  const product = productName ?? "A Hidden Product";
  switch (change.type) {
    case "product":
      return [change.details.name, change.details.quantity].filter(Boolean).join(", ");
    case "report":
      return `${product} · ${change.report.publisher}`;
    default:
      return product;
  }
}
