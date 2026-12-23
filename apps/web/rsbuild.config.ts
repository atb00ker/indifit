import path from "node:path";
import { defineConfig } from "@rsbuild/core";
import { pluginReact } from "@rsbuild/plugin-react";

export default defineConfig({
  plugins: [pluginReact()],
  html: {
    title: "Indifit",
    favicon: "./public/icon.svg",
    meta: {
      viewport: "width=device-width, initial-scale=1, viewport-fit=cover",
      "color-scheme": "light dark",
      description: "Nutrition, ingredients and independent tests of food sold in India.",
    },
    // Before the first paint, so that a chosen theme never flashes the other one.
    tags: [{ tag: "script", attrs: { src: "/theme.js" }, head: true, append: false }],
  },
  // Fonts and the barcode reader stay files, so a strict Content Security Policy can allow them.
  output: { dataUriLimit: 0 },
  server: {
    port: 4000,
    // The reverse proxy of a real server does the same.
    proxy: { "/api": process.env.API_URL ?? "http://localhost:3000" },
  },
  resolve: {
    alias: {
      "@web": path.join(import.meta.dirname, "src"),
      "@contracts": path.join(import.meta.dirname, "../../packages/contracts/ts"),
      "@ui": path.join(import.meta.dirname, "../../packages/ui/src"),
    },
  },
});
