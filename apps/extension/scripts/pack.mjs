// Makes the folder and the archive for each browser from one build.
import { execFileSync } from "node:child_process";
import { cpSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { SHOP_PATTERNS } from "../src/shops.ts";

const root = path.join(import.meta.dirname, "..");
const dist = path.join(root, "dist");
const { version } = JSON.parse(readFileSync(path.join(root, "../../package.json"), "utf8"));

const servers = "https: http://localhost:* http://127.0.0.1:*";
const policy = [
  "default-src 'self'",
  `connect-src ${servers}`,
  `img-src 'self' ${servers}`,
  "base-uri 'none'",
  "form-action 'none'",
  "object-src 'none'",
].join("; ");

const manifest = {
  manifest_version: 3,
  name: "Indifit",
  version,
  description: "Independent tests, news and nutrition for the food you shop for in India.",
  content_security_policy: { extension_pages: policy },
  permissions: ["storage"],
  // Asked for one server only, when the person connects to it.
  optional_host_permissions: ["https://*/*", "http://localhost/*", "http://127.0.0.1/*"],
  action: { default_title: "Indifit", default_popup: "panel.html" },
  options_ui: { page: "options.html", open_in_tab: true },
  content_scripts: [{ matches: SHOP_PATTERNS, js: ["content.js"] }],
  web_accessible_resources: [{ matches: SHOP_PATTERNS, resources: ["panel.html"] }],
};

const browsers = {
  chrome: { minimum_chrome_version: "120", background: { service_worker: "background.js" } },
  firefox: {
    background: { scripts: ["background.js"] },
    browser_specific_settings: {
      gecko: {
        id: "indifit@atb00ker",
        strict_min_version: "140.0",
        data_collection_permissions: { required: ["browsingActivity", "websiteContent"] },
      },
    },
  },
};

for (const [browser, more] of Object.entries(browsers)) {
  const folder = path.join(dist, browser);
  const archive = path.join(dist, `indifit-${browser}.zip`);
  rmSync(folder, { recursive: true, force: true });
  rmSync(archive, { force: true });
  cpSync(path.join(dist, "build"), folder, { recursive: true });
  writeFileSync(
    path.join(folder, "manifest.json"),
    `${JSON.stringify({ ...manifest, ...more }, null, 2)}\n`
  );
  execFileSync("zip", ["-qrX", archive, "."], { cwd: folder });
}
