// RSAuth's account routes. What needs a password is in `password.ts`.

import {
  type EnrollmentResponse,
  enrollmentBodySchema,
  type InviteUserRequest,
  sessionListBodySchema,
  setupStatusBodySchema,
  type UpdateUserRequest,
  type UserResponse,
  userBodySchema,
  userListBodySchema,
} from "@indifit/contracts";
import { queryOptions } from "@tanstack/react-query";
import { apiFetch, apiRequest } from "@web/api/client";
import API from "@web/api/endpoints";
import { PAGE_SIZE } from "@web/api/routes/catalog";

const { auth, routes } = API;
const POST = { method: "POST" } as const;

/** Which sign-in methods the server has, and whether the first account is missing. */
export const setupQuery = queryOptions({
  queryKey: ["auth", "setup"],
  queryFn: async ({ signal }) =>
    (await apiFetch(auth(routes.setup), setupStatusBodySchema, { signal })).data,
});

export async function fetchMe(signal?: AbortSignal): Promise<UserResponse> {
  return (await apiFetch(auth(routes.me), userBodySchema, { signal })).data;
}

export async function rename(displayName: string): Promise<UserResponse> {
  const options = { method: "PATCH", body: { displayName } } as const;
  return (await apiFetch(auth(routes.me), userBodySchema, options)).data;
}

export async function logout(): Promise<void> {
  // Nobody waits long for a server that is gone.
  await apiRequest(auth(routes.logout), { ...POST, signal: AbortSignal.timeout(5000) });
}

export const sessionsQuery = queryOptions({
  queryKey: ["auth", "sessions"],
  queryFn: async ({ signal }) =>
    (await apiFetch(auth(routes.sessions), sessionListBodySchema, { signal })).items,
});

export async function revokeSession(id: string): Promise<void> {
  await apiRequest(auth(routes.session(id)), { method: "DELETE" });
}

export async function revokeOtherSessions(): Promise<void> {
  await apiRequest(auth(routes.revokeOtherSessions), POST);
}

export function usersQuery(page = 0) {
  return queryOptions({
    queryKey: ["users", page],
    queryFn: ({ signal }) =>
      apiFetch(auth(routes.users), userListBodySchema, {
        query: { limit: PAGE_SIZE, offset: page * PAGE_SIZE },
        signal,
      }),
  });
}

export async function updateUser(id: string, body: UpdateUserRequest): Promise<void> {
  await apiRequest(auth(routes.user(id)), { method: "PATCH", body });
}

export async function decideUser(id: string, approved: boolean): Promise<void> {
  await apiRequest(auth(approved ? routes.approveUser(id) : routes.rejectUser(id)), POST);
}

export async function inviteUser(body: InviteUserRequest): Promise<EnrollmentResponse> {
  return (await apiFetch(auth(routes.inviteUser), enrollmentBodySchema, { ...POST, body })).data;
}

/** Ends the account's sessions and password, and answers a link's token for a new one. */
export async function resetUser(id: string): Promise<EnrollmentResponse> {
  return (await apiFetch(auth(routes.enrollUser(id)), enrollmentBodySchema, POST)).data;
}
