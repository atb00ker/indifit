import {
  type ErrorResponse,
  errorResponseSchema,
  REQUEST_ID_HEADER,
  retryAfterSecs,
} from "@indifit/contracts";
import { clearToken, getToken } from "@web/auth/token";
import { serverUrl } from "@web/config";
import { log } from "@web/logging";
import type { z } from "zod";

/** `ApiError.code` when the request never reached the server. */
export const NETWORK_ERROR = "NETWORK_ERROR";

/** A failed request. The message comes from the server and is safe to show. */
export class ApiError extends Error {
  readonly code?: string;
  readonly field?: string;
  readonly details: NonNullable<ErrorResponse["details"]>;
  /** Seconds to wait before another try. */
  readonly retryAfter?: number;

  constructor(
    readonly status: number,
    body: ErrorResponse
  ) {
    super(body.error);
    this.name = "ApiError";
    this.code = body.code;
    this.field = body.field;
    this.details = body.details ?? {};
    this.retryAfter = retryAfterSecs(body);
  }
}

export type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  /** Sent as JSON, or as it is for a file. */
  body?: unknown;
  query?: Record<string, string | number | undefined>;
  signal?: AbortSignal;
  /** Asked instead of the chosen server, before the person connects to it. */
  server?: string;
  /** Sent instead of the stored session, right after a sign-in. */
  token?: string;
};

function address(path: string, { query, server }: RequestOptions): string {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== "") params.set(name, String(value));
  }
  const text = params.toString();
  const full = `${path}${text ? `?${text}` : ""}`;
  return server ? `${server}${full}` : serverUrl(full);
}

function prepare(options: RequestOptions, token: string | null): RequestInit {
  const headers = new Headers({ Accept: "application/json" });
  if (token) headers.set("Authorization", `Bearer ${token}`);
  let body: BodyInit | undefined;
  if (options.body instanceof Blob) {
    headers.set("Content-Type", "application/octet-stream");
    body = options.body;
  } else if (options.body !== undefined) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(options.body);
  }
  return { method: options.method ?? "GET", headers, body, signal: options.signal };
}

async function readError(response: Response): Promise<ApiError> {
  const parsed = errorResponseSchema.safeParse(await response.json().catch(() => undefined));
  return new ApiError(
    response.status,
    parsed.success ? parsed.data : { error: `The server answered with status ${response.status}.` }
  );
}

/** Sends a request. Throws an `ApiError` unless the answer is a success. */
export async function apiRequest(path: string, options: RequestOptions = {}): Promise<Response> {
  const token = options.token ?? getToken();
  let response: Response;
  try {
    response = await fetch(address(path, options), prepare(options, token));
  } catch (error) {
    if (options.signal?.aborted) throw error;
    log("warn", "web.api.request.unreachable", { path });
    throw new ApiError(0, { error: "The server cannot be reached.", code: NETWORK_ERROR });
  }
  if (response.ok) return response;

  const error = await readError(response);
  log("warn", "web.api.request.failed", {
    path,
    status: error.status,
    code: error.code,
    requestId: response.headers.get(REQUEST_ID_HEADER) ?? undefined,
  });
  // The session ended or was revoked.
  if (error.status === 401 && error.code === "UNAUTHORIZED" && token && token === getToken()) {
    clearToken();
  }
  throw error;
}

export async function apiFetch<S extends z.ZodType>(
  path: string,
  schema: S,
  options: RequestOptions = {}
): Promise<z.output<S>> {
  const response = await apiRequest(path, options);
  const json: unknown = await response.json().catch(() => undefined);
  // The page left before the whole answer arrived.
  options.signal?.throwIfAborted();
  const parsed = schema.safeParse(json);
  if (parsed.success) return parsed.data;
  log("error", "web.api.response.invalid", { path, status: response.status });
  throw new ApiError(response.status, { error: "The server sent an unexpected answer." });
}

/** What to tell a person about any thrown value. */
export function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : "Something went wrong. Try again.";
}

/** Whether an address leads nowhere. The server answers 400 to an id it cannot read. */
export function isMissing(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 404 || error.status === 400);
}
