const SCHEME = "pbkdf2";

export async function hashSecret(secret, salt, iterations = 10000) {
  const encoded = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", encoded.encode(secret), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: encoded.encode(salt), iterations, hash: "SHA-256" },
    key,
    256,
  );
  const bytes = new Uint8Array(bits);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return `${SCHEME}$${iterations}$${salt}$${btoa(binary)}`;
}

export async function verifySecret(secret, stored) {
  if (!stored || !secret) return false;
  const [scheme, rounds, salt] = stored.split("$");
  if (scheme !== SCHEME || !rounds || !salt) return false;
  const actual = await hashSecret(secret, salt, Number(rounds));
  if (actual.length !== stored.length) return false;
  let difference = 0;
  for (let index = 0; index < actual.length; index += 1) {
    difference |= actual.charCodeAt(index) ^ stored.charCodeAt(index);
  }
  return difference === 0;
}

export async function lookupKey(secret) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret.trim().toUpperCase()));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function randomToken() {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

function toBase64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

function fromBase64Url(value) {
  const padded = value.replaceAll("-", "+").replaceAll("_", "/") + "===".slice((value.length + 3) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

async function hmacKey(secret) {
  return crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

/** Short-lived ticket so /api/clock can reuse an /api/identify face match without a second gallery scan. */
export async function issueFaceTicket(secret, { employeeId, stationId, companyId, distance = null }) {
  if (!secret) throw new Error("SESSION_SECRET is required for face tickets.");
  const payload = toBase64Url(new TextEncoder().encode(JSON.stringify({
    employeeId,
    stationId,
    companyId,
    distance,
    exp: Date.now() + 45_000,
    v: 1,
  })));
  const key = await hmacKey(secret);
  const signature = toBase64Url(new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload))));
  return `${payload}.${signature}`;
}

export async function verifyFaceTicket(secret, ticket) {
  if (!secret || !ticket || typeof ticket !== "string") return null;
  const [payload, signature] = ticket.split(".");
  if (!payload || !signature) return null;
  const key = await hmacKey(secret);
  const ok = await crypto.subtle.verify("HMAC", key, fromBase64Url(signature), new TextEncoder().encode(payload));
  if (!ok) return null;
  try {
    const claims = JSON.parse(new TextDecoder().decode(fromBase64Url(payload)));
    if (!claims?.employeeId || !claims?.stationId || !claims?.companyId) return null;
    if (Number(claims.exp) <= Date.now()) return null;
    return claims;
  } catch {
    return null;
  }
}
