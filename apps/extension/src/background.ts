import {
  confirmed,
  forget,
  type Looked,
  readLooked,
  rememberClosed,
  reportCount,
  saveLooked,
  wasClosed,
} from "@extension/looked";
import type { Message } from "@extension/messages";
import { match, readServer, ServerError } from "@extension/server";
import type { MatchRequest } from "@indifit/contracts";

/** Counts reports of a certain match, and marks a guess with a question mark. */
async function showBadge(tabId: number, looked?: Looked): Promise<void> {
  const product = confirmed(looked?.match);
  const reports = product ? reportCount(product) : 0;
  const guess = looked?.match?.confidence === "possible";
  const text = guess ? "?" : reports > 0 ? String(reports) : "";
  // The tab may be closed by now.
  await Promise.all([
    chrome.action.setBadgeText({ tabId, text }),
    chrome.action.setBadgeBackgroundColor({ tabId, color: guess ? "#8a4b00" : "#1f4fd1" }),
  ]).catch(() => undefined);
}

/** Finds the product of a page. The answer is whether to show the alert by itself. */
async function look(tab: number, page: MatchRequest): Promise<boolean> {
  const server = await readServer();
  if (!server) return false;
  const looked: Looked = { page };
  // The panel tells a page that is being looked up from one that is not a product.
  await saveLooked(tab, looked);
  try {
    looked.match = await match(server, page);
  } catch (error) {
    looked.error = error instanceof ServerError ? error.message : "Something went wrong.";
  }
  // The shopper may have gone on to another product meanwhile.
  if ((await readLooked(tab))?.page.url !== page.url) return false;
  await saveLooked(tab, looked);
  await showBadge(tab, looked);
  const product = confirmed(looked.match);
  return product !== undefined && reportCount(product) > 0 && !(await wasClosed(page.url));
}

async function leave(tab: number): Promise<void> {
  await forget(tab);
  await showBadge(tab);
}

chrome.runtime.onMessage.addListener((message: Message, sender, answer) => {
  const tab = sender.tab?.id;
  if (tab === undefined) return false;
  switch (message.type) {
    case "look":
      look(tab, message.page).then(answer, () => answer(false));
      // The answer comes later.
      return true;
    case "leave":
      void leave(tab);
      return false;
    case "close":
      void rememberClosed(message.url);
      return false;
    default:
      return false;
  }
});

chrome.tabs.onUpdated.addListener((tab, change) => {
  if (change.status === "loading") void forget(tab);
});
chrome.tabs.onRemoved.addListener((tab) => void forget(tab));

chrome.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === "install") void chrome.runtime.openOptionsPage();
});
