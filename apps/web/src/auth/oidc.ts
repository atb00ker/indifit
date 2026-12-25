// Sign-in at an OpenID Connect provider, with an authorization code and PKCE. See the
// integration guide of RSAuth, section 12.

import {
  bindToServer,
  type OidcProviderResponse,
  oidcSessionRequestSchema,
  type SignInResponse,
  signInBodySchema,
} from "@indifit/contracts";
import { ApiError, apiFetch, apiRequest } from "@web/api/client";
import API from "@web/api/endpoints";
import { publicUrl } from "@web/config";
import path from "@web/routes/path";
import { z } from "zod";

const FLOW_KEY = "indifit.oidc";
const discoverySchema = z.object({
  issuer: z.string(),
  authorization_endpoint: z.url(),
  token_endpoint: z.url(),
  authorization_response_iss_parameter_supported: z.boolean().optional(),
});
const flowSchema = z.object({
  state: z.string(),
  nonce: z.string(),
  verifier: z.string(),
  from: z.string(),
});

function failed(error: string): ApiError {
  return new ApiError(0, { error });
}

function encode(bytes: Uint8Array): string {
  const text = btoa(String.fromCharCode(...bytes));
  return text.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

const random = () => encode(crypto.getRandomValues(new Uint8Array(32)));
const redirectUri = () => `${window.location.origin}${path.callback}`;

/** A JSON answer of the provider. */
async function ask<S extends z.ZodType>(
  provider: OidcProviderResponse,
  url: string,
  schema: S,
  init?: RequestInit
): Promise<z.output<S>> {
  const response = await fetch(url, init).catch(() => undefined);
  const parsed = schema.safeParse(await response?.json().catch(() => undefined));
  if (!response?.ok || !parsed.success) throw failed(`${provider.name} did not answer.`);
  return parsed.data;
}

function discover(provider: OidcProviderResponse) {
  const base = provider.issuer.replace(/\/$/, "");
  return ask(provider, `${base}/.well-known/openid-configuration`, discoverySchema);
}

/** Leaves for the provider, which sends the person back to `path.callback`. */
export async function startOidc(provider: OidcProviderResponse, from: string): Promise<void> {
  const { authorization_endpoint: endpoint } = await discover(provider);
  const flow = { state: random(), nonce: random(), verifier: random(), from };
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(flow.verifier));
  sessionStorage.setItem(FLOW_KEY, JSON.stringify(flow));
  const url = new URL(endpoint);
  for (const [name, value] of Object.entries({
    response_type: "code",
    client_id: provider.clientId,
    redirect_uri: redirectUri(),
    scope: "openid profile email",
    state: flow.state,
    nonce: await bindToServer(publicUrl("/"), flow.nonce),
    code_challenge: encode(new Uint8Array(digest)),
    code_challenge_method: "S256",
  })) {
    url.searchParams.set(name, value);
  }
  window.location.assign(url);
}

/** Finishes the sign-in with what the provider added to the address. */
export async function finishOidc(
  provider: OidcProviderResponse,
  answer: URLSearchParams
): Promise<{ session: SignInResponse; from: string }> {
  const stored = sessionStorage.getItem(FLOW_KEY);
  sessionStorage.removeItem(FLOW_KEY);
  const flow = flowSchema.safeParse(JSON.parse(stored ?? "null")).data;
  if (!flow || answer.get("state") !== flow.state) {
    throw failed("This sign-in is not valid any more. Start again.");
  }
  const {
    issuer,
    token_endpoint: endpoint,
    authorization_response_iss_parameter_supported: named,
  } = await discover(provider);
  // A provider that names itself in its answer is the one the person was sent to (RFC 9207).
  const iss = answer.get("iss");
  if (iss === null ? named : iss !== issuer) {
    throw failed("This sign-in is not valid any more. Start again.");
  }
  const code = answer.get("code");
  if (!code) throw failed(`${provider.name} did not sign you in.`);
  const tokens = await ask(provider, endpoint, z.object({ id_token: z.string() }), {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri(),
      client_id: provider.clientId,
      code_verifier: flow.verifier,
    }),
  });
  const body = oidcSessionRequestSchema.parse({ idToken: tokens.id_token, nonce: flow.nonce });
  const { data } = await apiFetch(API.auth(API.routes.oidcSession), signInBodySchema, {
    method: "POST",
    body,
  });
  return { session: data, from: flow.from };
}

/** Makes the signed-in person the first administrator. */
export async function claimSetup(setupToken: string): Promise<void> {
  await apiRequest(API.auth(API.routes.oidcSetup), { method: "POST", body: { setupToken } });
}
