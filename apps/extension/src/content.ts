// Runs in every page of the supported shops. It looks only at product pages, and it adds nothing
// to the page before there is something to say.

import type { FrameMessage, Message } from "@extension/messages";
import { readBarcodes, readPage } from "@extension/page";
import { productPage } from "@extension/shops";

/** How often to check whether the shop swapped the page in place. */
const WATCH = 1000;
/** How long a swapped page gets to show its new product. */
const SETTLE = 1500;

const PANEL = chrome.runtime.getURL("panel.html");
let frame: HTMLIFrameElement | undefined;
/** The product page on screen, without its tracking parts. */
let current: string | undefined;
/** The barcodes that were there before the page was swapped. */
let stale = new Set<string>();

const send = (message: Message) => chrome.runtime.sendMessage(message);

function hide(): void {
  frame?.remove();
  frame = undefined;
}

function show(): void {
  hide();
  frame = document.createElement("iframe");
  frame.src = PANEL;
  frame.title = "Indifit";
  // Inline and important, so that no style of the shop reaches it.
  const style = {
    all: "initial",
    position: "fixed",
    top: "12px",
    right: "12px",
    width: "min(400px, calc(100vw - 24px))",
    height: "0",
    "max-height": "calc(100vh - 24px)",
    border: "0",
    "border-radius": "8px",
    "box-shadow": "0 12px 40px rgb(0 0 0 / 0.25)",
    "z-index": "2147483647",
  };
  for (const [name, value] of Object.entries(style)) {
    frame.style.setProperty(name, value, "important");
  }
  document.documentElement.append(frame);
}

async function look(url: string): Promise<void> {
  const alert: unknown = await send({ type: "look", page: readPage(url, stale) });
  if (alert === true && url === current) show();
}

function watch(): void {
  // After an update of the extension, the new version runs in new pages only.
  if (!chrome.runtime?.id) {
    clearInterval(timer);
    hide();
    return;
  }
  const url = productPage(location.href);
  if (url === current) return;
  current = url;
  hide();
  stale = readBarcodes();
  if (url === undefined) {
    void send({ type: "leave" });
    return;
  }
  setTimeout(() => {
    if (url === current) void look(url);
  }, SETTLE);
}

window.addEventListener("message", ({ source, origin, data }: MessageEvent<FrameMessage>) => {
  if (!frame || source !== frame.contentWindow || origin !== new URL(PANEL).origin) return;
  if (data.indifit === "size") {
    frame.style.setProperty("height", `${data.height}px`, "important");
  } else if (data.indifit === "close") {
    hide();
    if (current) void send({ type: "close", url: current });
  }
});

// Not `tabs.onUpdated`: that also fires when the shop only changes the address of the same product.
window.addEventListener("pagehide", () => {
  if (current && chrome.runtime?.id) void send({ type: "leave" });
});
window.addEventListener("pageshow", ({ persisted }) => {
  if (persisted && current && chrome.runtime?.id) void look(current);
});

const timer = setInterval(watch, WATCH);
current = productPage(location.href);
if (current) void look(current);
else void send({ type: "leave" });
