// The client's side of OPAQUE. It loads WebAssembly, so the page leaves it to `worker.ts`.

import { client, ready } from "@serenity-kit/opaque";

const steps = {
  startLogin: client.startLogin,
  finishLogin: client.finishLogin,
  startRegistration: client.startRegistration,
  finishRegistration: client.finishRegistration,
};

export type Steps = typeof steps;
export type Call = { step: keyof Steps; params: unknown };
export type Answer = { result: unknown } | { failed: true };

export async function run({ step, params }: Call): Promise<Answer> {
  try {
    await ready;
    return { result: (steps[step] as (params: unknown) => unknown)(params) };
  } catch {
    // Without the cause, which could hold what the step was given.
    return { failed: true };
  }
}
