import type { MatchRequest } from "@indifit/contracts";

/** From a shop page to the background script. */
export type Message =
  /** A product page opened. The answer is whether to show the alert. */
  | { type: "look"; page: MatchRequest }
  /** The product page is gone, although its tab is not. */
  | { type: "leave" }
  /** The shopper closed the alert of the page. */
  | { type: "close"; url: string };

/** From the alert to the shop page around it. */
export type FrameMessage = { indifit: "size"; height: number } | { indifit: "close" };
