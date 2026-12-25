// What the server knows this device by when a person signs in with a password. Attempts that send it
// have a lockout of their own, so a stranger who guesses cannot lock the person out here. It opens
// nothing by itself, and it stays after signing out.

import { publicUrl } from "@web/config";
import { readItem, writeItem } from "@web/storage";

const key = (username: string) =>
  `indifit.device:${new URL(publicUrl("/")).origin}:${username.toLowerCase()}`;

export const readDevice = (username: string) => readItem(key(username)) ?? undefined;
export const saveDevice = (username: string, device: string) => writeItem(key(username), device);
