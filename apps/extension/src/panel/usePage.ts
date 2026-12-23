import { type Looked, looksOf, readLooked } from "@extension/looked";
import { readServer } from "@extension/server";
import { useEffect, useState } from "react";

export type Page = {
  server?: string;
  looked?: Looked;
  /** Whether the panel opened by itself inside the shop page. */
  isAlert: boolean;
};

/** The tab the panel belongs to, and whether it is a frame in it. */
async function findTab(): Promise<{ id?: number; isAlert: boolean }> {
  const own = await chrome.tabs.getCurrent();
  if (own) return { id: own.id, isAlert: true };
  const [active] = await chrome.tabs.query({ active: true, currentWindow: true });
  return { id: active?.id, isAlert: false };
}

/** What is known about the page of the tab, also while the server still looks for it. */
export function usePage(): Page | undefined {
  const [page, setPage] = useState<Page>();
  useEffect(() => {
    let stop = () => {};
    let gone = false;
    const start = async () => {
      const [{ id, isAlert }, server] = await Promise.all([findTab(), readServer()]);
      const show = (looked?: Looked) => {
        if (!gone) setPage({ server, looked, isAlert });
      };
      if (id !== undefined && !gone) stop = looksOf(id, show);
      show(id === undefined ? undefined : await readLooked(id));
    };
    void start();
    return () => {
      gone = true;
      stop();
    };
  }, []);
  return page;
}
