// Stretching a password takes about half a second, which would freeze the page.

import { type Call, run } from "@web/auth/opaque/steps";

self.addEventListener("message", async (event: MessageEvent<Call>) => {
  self.postMessage(await run(event.data));
});
