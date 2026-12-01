const COOKIE = "rf_session";

const MANAGER = new Set(["overview", "employees", "stations", "credentials", "face", "attendance", "shifts", "leave", "jobs", "zones", "visitors", "assets", "reports", "audit"]);

export function can(role, action) {
  if (role === "owner") return true;
  if (role === "admin") return action !== "billing";
  return MANAGER.has(action);
}

export async function signSession(secret, session) {
  const body = bytesToBase64Url(new TextEncoder().encode(JSON.stringify(session)));
  const signature = await hmac(secret, body);
  return `${body}.${signature}`;
}

export async function readSession(request, secret) {
  return readCookie(request, secret, COOKIE);
}

export async function readAdminSession(request, secret) {
  const session = await readCookie(request, secret, "rf_admin");
  if (session?.role !== "platform") return null;
  return session;
}

export async function openToken(secret, token) {
  if (!secret || !token) return null;
  const dot = token.lastIndexOf(".");
  if (dot <= 0) return null;
  const body = token.slice(0, dot);
  const signature = token.slice(dot + 1);
  const expected = await hmac(secret, body);
  if (expected.length !== signature.length) return null;
  let difference = 0;
  for (let index = 0; index < expected.length; index += 1) difference |= expected.charCodeAt(index) ^ signature.charCodeAt(index);
  if (difference !== 0) return null;
  try {
    const session = JSON.parse(new TextDecoder().decode(base64UrlToBytes(body)));
    if (!session?.uid || !session.exp || session.exp < Date.now()) return null;
    return session;
  } catch {
    return null;
  }
}

async function readCookie(request, secret, name) {
  const header = request.headers.get("cookie") ?? "";
  const pair = header.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${name}=`));
  if (!pair) return null;
  return openToken(secret, decodeURIComponent(pair.slice(name.length + 1)));
}

export function sessionCookie(token) {
  return `${COOKIE}=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=43200`;
}

export function adminCookie(token) {
  return `rf_admin=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=43200`;
}

export function clearCookie() {
  return `${COOKIE}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`;
}

export function clearAdminCookie() {
  return `rf_admin=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`;
}

export function clearAllCookies() {
  return [clearCookie(), clearAdminCookie()];
}

/** Legacy forever token (still accepted). Prefer issueCompanyApiKey for rotatable keys. */
export async function companyApiToken(secret, companyId) {
  return `${companyId}.${await hmac(secret, `api:${companyId}`)}`;
}

export async function readApiCompany(db, secret, header) {
  const token = String(header || "").replace(/^Bearer\s+/i, "").trim();
  if (!token) return null;

  if (token.startsWith("ck_")) {
    if (!db) return null;
    const hash = await sha256Hex(token);
    const row = await db
      .prepare(
        `SELECT company_id FROM company_api_keys
         WHERE token_hash = ? AND status = 'active'`,
      )
      .bind(hash)
      .first();
    return row?.company_id || null;
  }

  const split = token.lastIndexOf(".");
  if (split <= 0) return null;
  const companyId = token.slice(0, split);
  const signature = token.slice(split + 1);
  const expected = await hmac(secret, `api:${companyId}`);
  if (expected.length !== signature.length) return null;
  let difference = 0;
  for (let index = 0; index < expected.length; index += 1) difference |= expected.charCodeAt(index) ^ signature.charCodeAt(index);
  return difference === 0 ? companyId : null;
}

export async function listCompanyApiKeys(db, companyId) {
  const rows = await db
    .prepare(
      `SELECT id, label, prefix, status, created_at, revoked_at
       FROM company_api_keys
       WHERE company_id = ?
       ORDER BY created_at DESC`,
    )
    .bind(companyId)
    .all();
  return rows.results ?? [];
}

export async function issueCompanyApiKey(db, companyId, label = "Integration") {
  const id = crypto.randomUUID();
  const secret = randomHex(24);
  const token = `ck_${id.replaceAll("-", "")}.${secret}`;
  const now = new Date().toISOString();
  await db
    .prepare(
      `INSERT INTO company_api_keys
       (id, company_id, label, prefix, token_hash, status, created_at, revoked_at)
       VALUES (?, ?, ?, ?, ?, 'active', ?, NULL)`,
    )
    .bind(id, companyId, String(label || "Integration").trim().slice(0, 80) || "Integration", token.slice(0, 12), await sha256Hex(token), now)
    .run();
  return { id, token, prefix: token.slice(0, 12), label: String(label || "Integration").trim().slice(0, 80) || "Integration" };
}

export async function revokeCompanyApiKey(db, companyId, keyId) {
  const row = await db
    .prepare("SELECT id FROM company_api_keys WHERE id = ? AND company_id = ? AND status = 'active'")
    .bind(keyId, companyId)
    .first();
  if (!row) {
    const error = new Error("That API key was not found.");
    error.status = 404;
    error.code = "api_key_missing";
    throw error;
  }
  await db
    .prepare("UPDATE company_api_keys SET status = 'revoked', revoked_at = ? WHERE id = ? AND company_id = ?")
    .bind(new Date().toISOString(), keyId, companyId)
    .run();
}

async function sha256Hex(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function randomHex(bytes) {
  const buf = new Uint8Array(bytes);
  crypto.getRandomValues(buf);
  return [...buf].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function hmac(secret, value) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value));
  return bytesToBase64Url(new Uint8Array(signature));
}

function bytesToBase64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

function base64UrlToBytes(value) {
  const padded = value.replaceAll("-", "+").replaceAll("_", "/") + "=".repeat((4 - (value.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}
