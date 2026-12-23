// What the extension found for the page of each tab, kept until the browser closes.

import type { MatchRequest, MatchResponse, ProductSummary } from "@indifit/contracts";

export type Looked = {
  page: MatchRequest;
  match?: MatchResponse /** Why there is no match. */;
  error?: string;
};

const key = (tab: number) => `tab.${tab}`;
const CLOSED = "closed";

export async function readLooked(tab: number): Promise<Looked | undefined> {
  return (await chrome.storage.session.get(key(tab)))[key(tab)] as Looked | undefined;
}

export async function saveLooked(tab: number, looked: Looked): Promise<void> {
  await chrome.storage.session.set({ [key(tab)]: looked });
}

export async function forget(tab: number): Promise<void> {
  await chrome.storage.session.remove(key(tab));
}

/** Another server knows nothing of what the last one found. */
export async function forgetAll(): Promise<void> {
  const keys = Object.keys(await chrome.storage.session.get());
  await chrome.storage.session.remove(keys.filter((name) => name !== CLOSED));
}

/** Tells about every change of a tab. The answer stops it. */
export function looksOf(tab: number, onChange: (looked?: Looked) => void): () => void {
  const listener = (changes: Record<string, chrome.storage.StorageChange>) => {
    const change = changes[key(tab)];
    if (change) onChange(change.newValue as Looked | undefined);
  };
  chrome.storage.session.onChanged.addListener(listener);
  return () => chrome.storage.session.onChanged.removeListener(listener);
}

async function readClosed(): Promise<string[]> {
  return ((await chrome.storage.session.get(CLOSED))[CLOSED] as string[] | undefined) ?? [];
}

export async function wasClosed(url: string): Promise<boolean> {
  return (await readClosed()).includes(url);
}

export async function rememberClosed(url: string): Promise<void> {
  await chrome.storage.session.set({ [CLOSED]: [...new Set([...(await readClosed()), url])] });
}

/** How many current tests and news items a product has. */
export function reportCount({
  evidence: { tests, news },
}: Pick<ProductSummary, "evidence">): number {
  return [tests, news].reduce(
    (sum, tally) => sum + tally.positive + tally.negative + tally.mixed + tally.neutral,
    0
  );
}

/** The product the page certainly sells. A guess is never one. */
export function confirmed(match: MatchResponse | undefined): ProductSummary | undefined {
  return match?.confidence === "confirmed" ? match.products[0] : undefined;
}
