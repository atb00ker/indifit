import { hasRole, type SignInResponse, type UserResponse } from "@indifit/contracts";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { errorMessage } from "@web/api/client";
import { fetchMe, logout, setupQuery } from "@web/api/routes/accounts";
import { clearToken, getToken, setToken, subscribeToken } from "@web/auth/token";
import { log } from "@web/logging";
import { useSyncExternalStore } from "react";

export type Session =
  | { status: "loading" }
  | { status: "signed-out" }
  | { status: "signed-in"; user: UserResponse }
  /** There is a token, but the server could not be asked about it. */
  | { status: "unknown"; error: unknown; retry: () => void };

const meKey = (token: string | null) => ["auth", "me", token];

export function useSession(): Session {
  const token = useSyncExternalStore(subscribeToken, getToken);
  const me = useQuery({
    queryKey: meKey(token),
    queryFn: ({ signal }) => fetchMe(signal),
    enabled: token !== null,
    staleTime: 5 * 60_000,
  });
  if (token === null) return { status: "signed-out" };
  if (me.data) return { status: "signed-in", user: me.data };
  if (me.isError) return { status: "unknown", error: me.error, retry: () => void me.refetch() };
  return { status: "loading" };
}

/** The signed-in person, or `undefined`. */
export function useUser(): UserResponse | undefined {
  const session = useSession();
  return session.status === "signed-in" ? session.user : undefined;
}

// These decide what to show. The server checks every request.
export function isModerator(user: UserResponse | undefined): boolean {
  return user !== undefined && !user.pending && hasRole(user.role, "manager");
}

export function isAdministrator(user: UserResponse | undefined): boolean {
  return user !== undefined && !user.pending && hasRole(user.role, "administrator");
}

export function useSignIn(): (response: SignInResponse) => void {
  const client = useQueryClient();
  return ({ token, user }) => {
    client.setQueryData(meKey(token), user);
    setToken(token);
    void client.invalidateQueries({ queryKey: setupQuery.queryKey });
  };
}

/** Replaces the signed-in person after a change of the account. */
export function useUpdateUser(): (user: UserResponse) => void {
  const client = useQueryClient();
  return (user) => client.setQueryData(meKey(getToken()), user);
}

export function useSignOut(): () => Promise<void> {
  const client = useQueryClient();
  return async () => {
    // This device forgets the session either way.
    await logout().catch((error) =>
      log("warn", "web.auth.sign-out.failed", { reason: errorMessage(error) })
    );
    clearToken();
    client.clear();
  };
}
