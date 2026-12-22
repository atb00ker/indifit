import {
  contributorSchema,
  detailsResponseSchema,
  listResponseSchema,
  type Submission,
  submissionSchema,
} from "@indifit/contracts";
import { queryOptions } from "@tanstack/react-query";
import { apiFetch, apiRequest } from "@web/api/client";
import API from "@web/api/endpoints";
import { PAGE_SIZE } from "@web/api/routes/catalog";
import { submissionsSchema } from "@web/api/routes/contributions";

const POST = { method: "POST" } as const;
const submissionBodySchema = detailsResponseSchema(submissionSchema);

/** Submissions of everyone, oldest first. */
export function queueQuery(status: string, page = 0) {
  return queryOptions({
    queryKey: ["submissions", "queue", status, page],
    queryFn: ({ signal }) =>
      apiFetch(API.queue, submissionsSchema, {
        query: { status, limit: PAGE_SIZE, offset: page * PAGE_SIZE },
        signal,
      }),
  });
}

export async function approve(id: string, note: string | null): Promise<Submission> {
  return (await apiFetch(API.approve(id), submissionBodySchema, { ...POST, body: { note } })).data;
}

export async function reject(id: string, note: string): Promise<Submission> {
  return (await apiFetch(API.reject(id), submissionBodySchema, { ...POST, body: { note } })).data;
}

export async function hideProduct(id: string, reason: string): Promise<void> {
  await apiRequest(API.hide(id), { ...POST, body: { reason } });
}

/** Marks a report as one of an older recipe, or as current again with `null`. */
export async function outdateReport(id: string, reason: string | null): Promise<void> {
  await apiRequest(API.outdate(id), { ...POST, body: { reason } });
}

export async function retractReport(id: string, reason: string): Promise<void> {
  await apiRequest(API.retract(id), { ...POST, body: { reason } });
}

export async function removeListing(id: string): Promise<void> {
  await apiRequest(API.listing(id), { method: "DELETE" });
}

export function contributorsQuery(page = 0, limit = PAGE_SIZE) {
  return queryOptions({
    queryKey: ["contributors", page, limit],
    queryFn: ({ signal }) =>
      apiFetch(API.contributors, listResponseSchema(contributorSchema), {
        query: { limit, offset: page * limit },
        signal,
      }),
  });
}

export async function setTrust(userId: string, trusted: boolean): Promise<void> {
  await apiRequest(API.trust(userId), { method: "PUT", body: { trusted } });
}
