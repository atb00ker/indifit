import path from "node:path";
import { defineConfig } from "@rsbuild/core";
import { pluginReact } from "@rsbuild/plugin-react";

const src = path.join(import.meta.dirname, "src");
const packages = path.join(import.meta.dirname, "../../packages");

export default defineConfig({
  plugins: [pluginReact()],
  source: {
    entry: {
      // The manifest names these two, and each has to be one file.
      background: { import: "./src/background.ts", html: false },
      content: { import: "./src/content.ts", html: false },
      options: "./src/options.tsx",
      panel: "./src/panel/index.tsx",
    },
  },
  html: { title: "Indifit", meta: { "color-scheme": "light dark" } },
  output: {
    dataUriLimit: 0,
    distPath: { root: "dist/build", js: "" },
    filename: { js: "[name].js" },
    legalComments: "none",
  },
  performance: { chunkSplit: { strategy: "all-in-one" } },
  resolve: {
    alias: {
      "@contracts": path.join(packages, "contracts/ts"),
      "@extension": src,
      "@ui": path.join(packages, "ui/src"),
    },
  },
});
