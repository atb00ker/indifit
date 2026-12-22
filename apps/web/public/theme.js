// Applies the chosen theme before the first paint. `src/theme.ts` owns the setting.
try {
  const theme = localStorage.getItem("indifit.theme");
  if (theme === "light" || theme === "dark") document.documentElement.style.colorScheme = theme;
} catch {
  // Storage is blocked. The page follows the system.
}
