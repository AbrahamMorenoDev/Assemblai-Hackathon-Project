const COOKIE_NAME = "assemblai_session";
const SESSION_SECONDS = 60 * 60 * 24 * 7;

function toBase64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function fromBase64Url(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(normalized + "=".repeat((4 - (normalized.length % 4)) % 4));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

function getSecret(env) {
  const secret = String(env.SESSION_SECRET || "");
  if (secret.length < 32) throw new Error("SESSION_SECRET must contain at least 32 characters.");
  return secret;
}

async function signingKey(secret) {
  return crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

function getCookie(request) {
  for (const part of (request.headers.get("cookie") || "").split(";")) {
    const [name, ...value] = part.trim().split("=");
    if (name === COOKIE_NAME) return value.join("=");
  }
  return "";
}

function isSecure(request, env) {
  const forwardedProto = request.headers.get("x-forwarded-proto") || "";
  return request.url.startsWith("https:") || forwardedProto.split(",")[0].trim() === "https" || env.NODE_ENV === "production";
}

export function isSameOrigin(request) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

export async function createSessionCookie(user, request, env) {
  const key = await signingKey(getSecret(env));
  const now = Math.floor(Date.now() / 1000);
  const header = toBase64Url(new TextEncoder().encode(JSON.stringify({ alg: "HS256", typ: "JWT" })));
  const payload = toBase64Url(new TextEncoder().encode(JSON.stringify({
    sub: String(user.id), username: String(user.username), session_code: String(user.session_code || ""),
    iat: now, exp: now + SESSION_SECONDS,
  })));
  const input = `${header}.${payload}`;
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(input)));
  const token = `${input}.${toBase64Url(signature)}`;
  return `${COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_SECONDS}${isSecure(request, env) ? "; Secure" : ""}`;
}

export function clearSessionCookie(request, env = {}) {
  return `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${isSecure(request, env) ? "; Secure" : ""}`;
}

export async function readSession(request, env) {
  const token = getCookie(request);
  if (!token) return null;
  try {
    const [headerPart, payloadPart, signaturePart] = token.split(".");
    if (!headerPart || !payloadPart || !signaturePart) return null;
    const header = JSON.parse(new TextDecoder().decode(fromBase64Url(headerPart)));
    const payload = JSON.parse(new TextDecoder().decode(fromBase64Url(payloadPart)));
    if (header.alg !== "HS256" || !payload.sub || !payload.username || Number(payload.exp) <= Date.now() / 1000) return null;
    const valid = await crypto.subtle.verify("HMAC", await signingKey(getSecret(env)), fromBase64Url(signaturePart), new TextEncoder().encode(`${headerPart}.${payloadPart}`));
    return valid ? { id: String(payload.sub), username: String(payload.username), session_code: String(payload.session_code || "") } : null;
  } catch {
    return null;
  }
}
