// Password sign-in with OPAQUE. The server never gets a password, only the messages of the
// protocol. See the integration guide of RSAuth, section 16.

import {
  bindToServer,
  opaqueEnrollStartBodySchema,
  opaqueLoginStartBodySchema,
  opaquePasswordStartBodySchema,
  opaqueRegisterStartBodySchema,
  type SignInResponse,
  signInBodySchema,
} from "@indifit/contracts";
import { ApiError, apiFetch, apiRequest } from "@web/api/client";
import API from "@web/api/endpoints";
import { readDevice, saveDevice } from "@web/auth/device";
import { type Opaque, withOpaque } from "@web/auth/opaque/client";
import { publicUrl } from "@web/config";
import { log } from "@web/logging";

const { auth, routes } = API;
const POST = { method: "POST" } as const;

/** Shows the server that the password was proven to it, so no other server can pass it on. */
const proveTo = (sessionKey: string) => bindToServer(publicUrl("/"), sessionKey);

/** Makes the server's record of a new password around its answer from `start`. */
async function newRecord<T extends { registrationResponse: string }>(
  opaque: Opaque,
  password: string,
  start: (registrationRequest: string) => Promise<{ data: T }>
): Promise<T & { registrationRecord: string }> {
  const begun = await opaque("startRegistration", { password });
  const { data } = await start(begun.registrationRequest);
  const { registrationRecord } = await opaque("finishRegistration", {
    clientRegistrationState: begun.clientRegistrationState,
    registrationResponse: data.registrationResponse,
    password,
  });
  return { ...data, registrationRecord };
}

/** Registers the same password again when the server moves to a new setup. */
async function renewRecord(
  opaque: Opaque,
  password: string,
  { token, rekey }: SignInResponse
): Promise<void> {
  const { registration, registrationRecord } = await newRecord(
    opaque,
    password,
    (registrationRequest) =>
      apiFetch(auth(routes.opaqueRekeyStart), opaqueRegisterStartBodySchema, {
        ...POST,
        token,
        body: { rekey, registrationRequest },
      })
  );
  const body = { registration, registrationRecord };
  await apiRequest(auth(routes.opaqueRekeyFinish), { ...POST, token, body });
}

export function signIn(username: string, password: string): Promise<SignInResponse> {
  return withOpaque(async (opaque) => {
    const { clientLoginState, startLoginRequest } = await opaque("startLogin", { password });
    const started = await apiFetch(auth(routes.opaqueLoginStart), opaqueLoginStartBodySchema, {
      ...POST,
      body: { username, credentialRequest: startLoginRequest, device: readDevice(username) },
    });
    const proof = await opaque("finishLogin", {
      clientLoginState,
      loginResponse: started.data.credentialResponse,
      password,
    });
    if (!proof) {
      const error = "The username or password is wrong.";
      throw new ApiError(401, { error, code: "INVALID_CREDENTIALS" });
    }
    const { data } = await apiFetch(auth(routes.opaqueLoginFinish), signInBodySchema, {
      ...POST,
      body: {
        login: started.data.login,
        credentialFinalization: proof.finishLoginRequest,
        serverProof: await proveTo(proof.sessionKey),
      },
    });
    if (data.device) saveDevice(username, data.device);
    if (data.rekey) {
      // The old record keeps working, and the next sign-in tries again.
      await renewRecord(opaque, password, data).catch(() => log("warn", "web.auth.rekey.failed"));
    }
    return data;
  });
}

export type NewAccount = {
  username: string;
  displayName: string;
  password: string;
  /** For the first account, which becomes the administrator. */
  setupToken?: string;
};

export function register(account: NewAccount): Promise<SignInResponse> {
  const { username, displayName, password, setupToken } = account;
  return withOpaque(async (opaque) => {
    const { registration, registrationRecord } = await newRecord(
      opaque,
      password,
      (registrationRequest) =>
        apiFetch(auth(routes.opaqueRegisterStart), opaqueRegisterStartBodySchema, {
          ...POST,
          body: { username, registrationRequest },
        })
    );
    const body = { registration, displayName, setupToken, registrationRecord };
    const path = auth(routes.opaqueRegisterFinish);
    return (await apiFetch(path, signInBodySchema, { ...POST, body })).data;
  });
}

/** Sets the password of an invited account with the token of its link, and signs it in. */
export async function enroll(enrollment: string, password: string): Promise<SignInResponse> {
  const username = await withOpaque(async (opaque) => {
    const record = await newRecord(opaque, password, (registrationRequest) =>
      apiFetch(auth(routes.opaqueEnrollStart), opaqueEnrollStartBodySchema, {
        ...POST,
        body: { enrollment, registrationRequest },
      })
    );
    const body = {
      registration: record.registration,
      registrationRecord: record.registrationRecord,
    };
    await apiRequest(auth(routes.opaqueEnrollFinish), { ...POST, body });
    return record.username;
  });
  return signIn(username, password);
}

/** Changes the password. The server ends every other session of the account. */
export function changePassword(username: string, current: string, next: string): Promise<void> {
  return withOpaque(async (opaque) => {
    const login = await opaque("startLogin", { password: current });
    const record = await opaque("startRegistration", { password: next });
    const { data } = await apiFetch(
      auth(routes.opaquePasswordStart),
      opaquePasswordStartBodySchema,
      {
        ...POST,
        body: {
          credentialRequest: login.startLoginRequest,
          registrationRequest: record.registrationRequest,
          device: readDevice(username),
        },
      }
    );
    const proof = await opaque("finishLogin", {
      clientLoginState: login.clientLoginState,
      loginResponse: data.credentialResponse,
      password: current,
    });
    if (!proof) {
      throw new ApiError(400, { error: "The current password is wrong.", field: "current" });
    }
    const { registrationRecord } = await opaque("finishRegistration", {
      clientRegistrationState: record.clientRegistrationState,
      registrationResponse: data.registrationResponse,
      password: next,
    });
    const body = {
      change: data.change,
      credentialFinalization: proof.finishLoginRequest,
      serverProof: await proveTo(proof.sessionKey),
      registrationRecord,
    };
    await apiRequest(auth(routes.opaquePasswordFinish), { ...POST, body });
  });
}
