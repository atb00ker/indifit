import { readItem, writeItem } from "@web/storage";

/** Whether this is the Android app. It brings its own pages, so it has to know the server. */
export const isApp = "__TAURI_INTERNALS__" in globalThis;

const SERVER_KEY = "indifit.server";

/** The server the person chose in the app. */
export const readServer = () => readItem(SERVER_KEY);
export const saveServer = (address: string | null) => writeItem(SERVER_KEY, address);

/** An address on the server. It serves the web app and the API together. */
export const serverUrl = (path: string) => `${isApp ? (readServer() ?? "") : ""}${path}`;

/** The address of a page for other people. */
export const publicUrl = (path: string) =>
  isApp ? serverUrl(path) : `${globalThis.location.origin}${path}`;
