import {
  type Change,
  detailsResponseSchema,
  listResponseSchema,
  photoResponseSchema,
  type Submission,
  submissionSchema,
} from "@indifit/contracts";
import { queryOptions } from "@tanstack/react-query";
import { apiFetch, apiRequest } from "@web/api/client";
import API from "@web/api/endpoints";
import { PAGE_SIZE } from "@web/api/routes/catalog";

const submissionBodySchema = detailsResponseSchema(submissionSchema);
export const submissionsSchema = listResponseSchema(submissionSchema);

/** The signed-in person's submissions, newest first. */
export function mineQuery(page = 0, limit = PAGE_SIZE) {
  return queryOptions({
    queryKey: ["submissions", "mine", page, limit],
    queryFn: ({ signal }) =>
      apiFetch(API.submissions, submissionsSchema, {
        query: { limit, offset: page * limit },
        signal,
      }),
  });
}

export async function submitChange(change: Change): Promise<Submission> {
  const options = { method: "POST", body: change } as const;
  return (await apiFetch(API.submissions, submissionBodySchema, options)).data;
}

export async function withdraw(id: string): Promise<void> {
  await apiRequest(API.submission(id), { method: "DELETE" });
}

/** Uploads a photo and answers its id. */
export async function uploadPhoto(photo: Blob): Promise<string> {
  const schema = detailsResponseSchema(photoResponseSchema);
  return (await apiFetch(API.photos, schema, { method: "POST", body: photo })).data.id;
}

/** A photo that is not public yet, for its owner and moderators. */
export function previewQuery(photoId: string) {
  return queryOptions({
    queryKey: ["photos", "preview", photoId],
    queryFn: async ({ signal }) => (await apiRequest(API.photoPreview(photoId), { signal })).blob(),
    staleTime: Number.POSITIVE_INFINITY,
  });
}
