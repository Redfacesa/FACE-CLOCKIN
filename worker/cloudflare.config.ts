import { bindings, defineConfig, triggers } from "cf/config";

export default defineConfig({
  accountId: "005bec1d73eb20962f202beec0caa958",
  worker: {
    name: "tryclockin",
    entrypoint: "./src/index.js",
    compatibilityDate: "2026-11-27",
    triggers: [triggers.scheduled({ schedule: "*/15 * * * *" })],
    env: {
      DB: bindings.d1({
        name: "tryclockin",
        id: "59bf54cc-c7df-4386-8e8c-800ac07c8c73",
      }),
      FILES: bindings.r2({ name: "tryclockin-files" }),
      FACE_INDEX: bindings.vectorize({ name: "clokit-faces" }),
      SESSION_SECRET: bindings.secret(),
      MAIL_API_TOKEN: bindings.secret(),
      MAIL_MAILBOX_ID: bindings.text("AC78ebed25f1b4f40d44628f942c9b"),
      PAYSTACK_SECRET_KEY: bindings.secret(),
      PLATFORM_ADMINS: bindings.text("info@redface.co.za,redfacesa@gmail.com,manacekapinga1@gmail.com"),
      SMTP_PASSWORD: bindings.secret(),
      SMTP_USER: bindings.text("info@redface.co.za"),
    },
  },
});
