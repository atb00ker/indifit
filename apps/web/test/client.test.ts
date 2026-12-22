import { afterEach, expect, test } from "@rstest/core";
import { ApiError, apiFetch, NETWORK_ERROR } from "@web/api/client";
import { clearToken, getToken, setToken } from "@web/auth/token";
import { z } from "zod";

const realFetch = globalThis.fetch;
let sent: { url: string; headers: Headers }[] = [];

function answer(status: number, body: unknown): void {
  globalThis.fetch = async (input, init) => {
    sent.push({ url: String(input), headers: new Headers(init?.headers) });
    return Response.json(body, { status });
  };
}

async function failure(): Promise<ApiError> {
  const error = await apiFetch("/x", z.object({})).catch((reason) => reason);
  if (!(error instanceof ApiError)) throw new Error("expected an ApiError");
  return error;
}

afterEach(() => {
  globalThis.fetch = realFetch;
  sent = [];
  clearToken();
});

test("sends the session and leaves empty filters out", async () => {
  answer(200, { ok: true });
  setToken("secret");
  const query = { query: "", kind: "fresh", limit: 5, tests: undefined };
  await apiFetch("/x", z.object({ ok: z.boolean() }), { query });
  expect(sent[0]?.url).toBe("http://localhost:3000/x?kind=fresh&limit=5");
  expect(sent[0]?.headers.get("authorization")).toBe("Bearer secret");
});

test("signs out when the session ended, not on another refusal", async () => {
  setToken("secret");
  answer(403, { error: "Not yours.", code: "FORBIDDEN" });
  expect((await failure()).message).toBe("Not yours.");
  expect(getToken()).toBe("secret");
  answer(401, { error: "Sign in.", code: "UNAUTHORIZED" });
  await failure();
  expect(getToken()).toBeNull();
});

test("names a server that is away and an answer it cannot read", async () => {
  globalThis.fetch = async () => {
    throw new TypeError("failed");
  };
  expect((await failure()).code).toBe(NETWORK_ERROR);
  answer(200, "text");
  expect((await failure()).message).toBe("The server sent an unexpected answer.");
});
