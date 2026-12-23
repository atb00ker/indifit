/**
 * The server a person typed, as an origin. `undefined` when nothing safe can be made of it: only
 * a server on the same device may do without HTTPS.
 */
export function serverAddress(text: string): string | undefined {
  const typed = text.trim();
  try {
    const url = new URL(typed.includes("://") ? typed : `https://${typed}`);
    const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
    const safe = url.protocol === "https:" || (url.protocol === "http:" && local);
    return safe ? url.origin : undefined;
  } catch {
    return undefined;
  }
}
