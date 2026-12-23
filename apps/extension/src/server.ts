// The Indifit server the person chose. The web app and the API share its address.

// First, so that it applies to the schemas of the contracts.
import "@extension/zod";
import {
  detailsResponseSchema,
  errorResponseSchema,
  listResponseSchema,
  type MatchRequest,
  matchResponseSchema,
  nutrientSchema,
  productResponseSchema,
} from "@indifit/contracts";
import type { z } from "zod";

const KEY = "server";
/** A browser stops the background script that waits much longer. */
const PATIENCE = 20_000;

export async function readServer(): Promise<string | undefined> {
  const stored = (await chrome.storage.local.get(KEY))[KEY];
  return typeof stored === "string" ? stored : undefined;
}

export async function saveServer(address: string): Promise<void> {
  await chrome.storage.local.set({ [KEY]: address });
}

/** What the browser is asked to allow. Firefox takes no port here, so it covers all of the host. */
export function permissionFor(server: string): string {
  const { protocol, hostname } = new URL(server);
  return `${protocol}//${hostname}/*`;
}

/** Why the server gave no answer, in words for the shopper. */
export class ServerError extends Error {}

async function ask<S extends z.ZodType>(
  server: string,
  path: string,
  schema: S,
  init?: RequestInit
): Promise<z.output<S>> {
  const response = await fetch(`${server}/api/v1${path}`, {
    ...init,
    credentials: "omit",
    referrerPolicy: "no-referrer",
    signal: AbortSignal.timeout(PATIENCE),
  }).catch(() => {
    throw new ServerError("The Indifit server cannot be reached.");
  });
  const body: unknown = await response.json().catch(() => undefined);
  if (!response.ok) {
    const problem = errorResponseSchema.safeParse(body);
    throw new ServerError(
      problem.success ? problem.data.error : `The server answered with status ${response.status}.`
    );
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw new ServerError("This is not a current Indifit server.");
  return parsed.data;
}

export async function match(server: string, page: MatchRequest) {
  const { data } = await ask(
    server,
    "/listings/match",
    detailsResponseSchema(matchResponseSchema),
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(page),
    }
  );
  return data;
}

export async function readProduct(server: string, id: string) {
  const schema = detailsResponseSchema(productResponseSchema);
  return (await ask(server, `/products/${encodeURIComponent(id)}`, schema)).data;
}

export async function readNutrients(server: string) {
  return (await ask(server, "/nutrients", listResponseSchema(nutrientSchema))).items;
}

export const productAddress = (server: string, id: string) => `${server}/products/${id}`;
export const photoAddress = (server: string, id: string) => `${server}/api/v1/photos/${id}`;
export const searchAddress = (server: string, query: string) =>
  `${server}/?q=${encodeURIComponent(query)}`;
export const addAddress = (server: string, barcode: string | null) =>
  `${server}/contribute?add=${encodeURIComponent(barcode ?? "")}`;
