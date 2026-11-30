/**
 * Builds a Workers content FormData from local modules and prints nothing secret.
 * Used by the agent via Cloudflare MCP when CLOUDFLARE_API_TOKEN is unavailable.
 * This file is a local helper only.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const files = [
  "src/index.js",
  "src/clock.js",
  "src/crypto.js",
  "src/db.js",
  "src/page.js",
  "src/auth.js",
  "src/platform.js",
  "src/manage.js",
  "src/mail.js",
  "src/faceui.js",
  "src/payroll.js",
  "src/site.js",
  "src/pricing.js",
  "vendor/uqr.mjs",
];

const out = {};
for (const name of files) {
  out[name] = readFileSync(join(root, name), "utf8");
}
process.stdout.write(JSON.stringify({
  main_module: "src/index.js",
  compatibility_date: "2026-11-27",
  modules: Object.fromEntries(Object.entries(out).map(([k, v]) => [k, Buffer.from(v).toString("base64")])),
}));
