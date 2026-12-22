import { readItem, writeItem } from "@web/storage";

/** `public/theme.js` reads the same key before the first paint. */
const THEME_KEY = "indifit.theme";

export const THEMES = ["system", "light", "dark"] as const;
export type Theme = (typeof THEMES)[number];

export function readTheme(): Theme {
  const stored = readItem(THEME_KEY);
  return stored === "light" || stored === "dark" ? stored : "system";
}

export function applyTheme(theme: Theme): void {
  writeItem(THEME_KEY, theme === "system" ? null : theme);
  document.documentElement.style.colorScheme = theme === "system" ? "" : theme;
}
