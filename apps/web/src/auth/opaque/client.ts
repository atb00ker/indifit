import type { Answer, Call, Steps } from "@web/auth/opaque/steps";

/** Runs one step of OPAQUE away from the page. */
export type Opaque = <N extends keyof Steps>(
  step: N,
  params: Parameters<Steps[N]>[0]
) => Promise<ReturnType<Steps[N]>>;

/** Gives `flow` a worker of its own. It ends with the flow, and with it every trace of the password. */
export async function withOpaque<R>(flow: (opaque: Opaque) => Promise<R>): Promise<R> {
  const worker = new Worker(new URL("@web/auth/opaque/worker.ts", import.meta.url));
  const ask = (call: Call) =>
    new Promise<Answer>((resolve) => {
      worker.onmessage = (event: MessageEvent<Answer>) => resolve(event.data);
      worker.onerror = () => resolve({ failed: true });
      worker.postMessage(call);
    });
  const opaque = async (step: keyof Steps, params: unknown) => {
    const answer = await ask({ step, params });
    if ("failed" in answer) throw new Error("web.auth.opaque.failed");
    return answer.result;
  };
  try {
    return await flow(opaque as Opaque);
  } finally {
    worker.terminate();
  }
}
