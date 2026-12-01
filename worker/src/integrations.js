/** Phase 7: outbound webhooks for external systems. */

const SUPPORTED_EVENTS = [
  "attendance.clock_in",
  "attendance.clock_out",
  "access.zone_enter",
  "access.zone_exit",
];

function httpError(message, status, code) {
  const error = new Error(message);
  error.status = status;
  error.code = code;
  return error;
}

export function supportedWebhookEvents() {
  return [...SUPPORTED_EVENTS];
}

export async function listWebhooks(db, companyId) {
  const rows = await db
    .prepare(
      `SELECT id, url, events_json, status, created_at, updated_at
       FROM integration_webhooks
       WHERE company_id = ?
       ORDER BY created_at DESC`,
    )
    .bind(companyId)
    .all();
  return (rows.results ?? []).map((row) => ({
    ...row,
    events: safeEvents(row.events_json),
  }));
}

export async function createWebhook(db, companyId, { url, events }) {
  const cleaned = String(url || "").trim();
  if (!/^https:\/\//i.test(cleaned)) throw httpError("Webhook URL must start with https://", 400, "webhook_url");
  const selected = normalizeEvents(events);
  if (!selected.length) throw httpError("Choose at least one event.", 400, "webhook_events");
  const id = crypto.randomUUID();
  const secret = randomSecret();
  const now = new Date().toISOString();
  await db
    .prepare(
      `INSERT INTO integration_webhooks
       (id, company_id, url, secret, events_json, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'active', ?, ?)`,
    )
    .bind(id, companyId, cleaned, secret, JSON.stringify(selected), now, now)
    .run();
  return { id, url: cleaned, secret, events: selected };
}

export async function deleteWebhook(db, companyId, webhookId) {
  const row = await db
    .prepare("SELECT id FROM integration_webhooks WHERE id = ? AND company_id = ?")
    .bind(webhookId, companyId)
    .first();
  if (!row) throw httpError("That webhook was not found.", 404, "webhook_missing");
  await db.prepare("DELETE FROM integration_webhooks WHERE id = ? AND company_id = ?").bind(webhookId, companyId).run();
}

export function scheduleWebhook(ctx, db, companyId, type, data) {
  if (!SUPPORTED_EVENTS.includes(type)) return;
  const run = deliverWebhooks(db, companyId, type, data).catch((error) => {
    console.log(JSON.stringify({ event: "webhook_dispatch_failed", type, error: String(error?.message || error) }));
  });
  if (ctx?.waitUntil) ctx.waitUntil(run);
  else return run;
}

async function deliverWebhooks(db, companyId, type, data) {
  let hooks = [];
  try {
    const rows = await db
      .prepare(
        `SELECT id, url, secret, events_json
         FROM integration_webhooks
         WHERE company_id = ? AND status = 'active'`,
      )
      .bind(companyId)
      .all();
    hooks = rows.results ?? [];
  } catch (error) {
    // Table may not exist until migration lands.
    console.log(JSON.stringify({ event: "webhook_list_failed", error: String(error?.message || error) }));
    return;
  }
  const bodyObj = {
    id: crypto.randomUUID(),
    type,
    occurred_at: data?.occurred_at || new Date().toISOString(),
    company_id: companyId,
    data,
  };
  const body = JSON.stringify(bodyObj);
  await Promise.all(
    hooks
      .filter((hook) => safeEvents(hook.events_json).includes(type))
      .map(async (hook) => {
        const signature = await signBody(hook.secret, body);
        try {
          const response = await fetch(hook.url, {
            method: "POST",
            headers: {
              "content-type": "application/json",
              "user-agent": "ClokIt-Webhooks/1",
              "x-clokit-event": type,
              "x-clokit-signature": signature,
              "x-clokit-delivery": bodyObj.id,
            },
            body,
          });
          if (!response.ok) {
            console.log(JSON.stringify({ event: "webhook_http_error", hookId: hook.id, status: response.status, type }));
          }
        } catch (error) {
          console.log(JSON.stringify({ event: "webhook_network_error", hookId: hook.id, type, error: String(error?.message || error) }));
        }
      }),
  );
}

function normalizeEvents(events) {
  const list = Array.isArray(events)
    ? events
    : String(events || "")
        .split(",")
        .map((part) => part.trim())
        .filter(Boolean);
  return [...new Set(list.filter((event) => SUPPORTED_EVENTS.includes(event)))];
}

function safeEvents(raw) {
  try {
    const parsed = JSON.parse(raw || "[]");
    return Array.isArray(parsed) ? parsed.filter((event) => SUPPORTED_EVENTS.includes(event)) : [];
  } catch {
    return [];
  }
}

function randomSecret() {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function signBody(secret, body) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body));
  return `sha256=${[...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, "0")).join("")}`;
}
