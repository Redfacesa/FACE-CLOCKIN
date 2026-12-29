import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const files = ["src/index.js", "src/clock.js", "src/crypto.js", "src/db.js", "src/page.js", "src/auth.js", "src/platform.js", "src/manage.js", "src/mail.js", "src/mail-templates.js", "src/brand.js", "src/brand-assets.js", "src/face-assets.js", "src/face-runtime.js", "src/faceui.js", "src/face-index.js", "src/payroll.js", "src/site.js", "src/landing.js", "src/pricing.js", "src/ops.js", "src/access.js", "src/industry-templates.js", "src/integrations.js", "src/audit.js", "src/alerts.js", "vendor/uqr.mjs"];
const modules = files.map((name) => ({ name, b64: Buffer.from(readFileSync(join(root, name), "utf8")).toString("base64") }));

const code = `async () => {
  const modules = ${JSON.stringify(modules)};
  const form = new FormData();
  const metadata = {
    main_module: "src/index.js",
    compatibility_date: "2026-11-27",
    bindings: [
      { type: "d1", name: "DB", id: "59bf54cc-c7df-4386-8e8c-800ac07c8c73" },
      { type: "r2_bucket", name: "FILES", bucket_name: "tryclockin-files" },
      { type: "vectorize", name: "FACE_INDEX", index_name: "clokit-faces" },
      { type: "plain_text", name: "MAIL_MAILBOX_ID", text: "AC78ebed25f1b4f40d44628f942c9b" },
      { type: "plain_text", name: "PLATFORM_ADMINS", text: "info@redface.co.za,redfacesa@gmail.com,manacekapinga1@gmail.com" },
      { type: "plain_text", name: "SMTP_USER", text: "info@redface.co.za" },
    ],
    keep_bindings: ["secret_text"],
  };
  form.append("metadata", new Blob([JSON.stringify(metadata)], { type: "application/json" }));
  for (const mod of modules) {
    const bytes = Uint8Array.from(atob(mod.b64), (c) => c.charCodeAt(0));
    form.append(mod.name, new Blob([bytes], { type: "application/javascript+module" }), mod.name);
  }
  const uploaded = await cloudflare.request({
    method: "PUT",
    path: \`/accounts/\${accountId}/workers/scripts/tryclockin\`,
    body: form,
  });
  return { success: uploaded.success, etag: uploaded.result?.etag || null, moduleCount: modules.length };
}
`;

writeFileSync(join(root, ".deploy-content-code.js"), code);
console.log(`wrote .deploy-content-code.js modules=${modules.length} bytes=${code.length}`);
