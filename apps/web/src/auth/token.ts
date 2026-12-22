// The session token. It stays in `localStorage`, so a person stays signed in, and every tab
// follows it.

import { readItem, writeItem } from "@web/storage";

const TOKEN_KEY = "indifit.token";
const listeners = new Set<() => void>();
let current = readItem(TOKEN_KEY);

function change(token: string | null): void {
  if (token === current) return;
  current = token;
  for (const listener of listeners) listener();
}

export function getToken(): string | null {
  return current;
}

export function setToken(token: string): void {
  writeItem(TOKEN_KEY, token);
  change(token);
}

export function clearToken(): void {
  writeItem(TOKEN_KEY, null);
  change(null);
}

export function subscribeToken(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// Another tab signed in or out.
globalThis.addEventListener?.("storage", (event: StorageEvent) => {
  if (event.key === TOKEN_KEY || event.key === null) change(readItem(TOKEN_KEY));
});
