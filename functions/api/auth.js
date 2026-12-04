import { getSupabaseConfig, supabaseRequest } from "../_shared/supabase.js";
import { clearSessionCookie, createSessionCookie, isSameOrigin, readSession } from "../_shared/session.js";

const json = (data, status = 200, headers = {}) => Response.json(data, { status, headers });
const PBKDF2_ITERATIONS = 210000;

function toHex(bytes) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function fromHex(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let index = 0; index < bytes.length; index += 1) bytes[index] = parseInt(hex.slice(index * 2, index * 2 + 2), 16);
  return bytes;
}

function secureEqual(left, right) {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  return difference === 0;
}

async function hashPassword(password, saltHex, iterations = PBKDF2_ITERATIONS) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: fromHex(saltHex), iterations }, key, 256);
  return toHex(new Uint8Array(bits));
}

function newSalt() {
  return toHex(crypto.getRandomValues(new Uint8Array(16)));
}

function generateSessionCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return `ASM-${Array.from(bytes, (byte) => chars[byte % chars.length]).join("")}`;
}

function publicUser(row) {
  return { id: String(row.id), username: row.username, session_code: row.session_code || "" };
}

async function findUser(config, username) {
  const rows = await supabaseRequest(config, `/rest/v1/app_users?username=eq.${encodeURIComponent(username)}&select=id,username,password_hash,password_salt,session_code&limit=1`);
  return Array.isArray(rows) ? rows[0] || null : null;
}

async function verifyPassword(config, user, password) {
  const storedHash = String(user.password_hash || "");
  const salt = String(user.password_salt || "");
  if (storedHash.startsWith("pbkdf2-sha256$")) {
    const [, iterationText, expected] = storedHash.split("$");
    const iterations = Number(iterationText);
    if (!Number.isInteger(iterations) || iterations < 100000 || iterations > 1000000 || !expected) return false;
    return secureEqual(await hashPassword(password, salt, iterations), expected);
  }

  // Migra las contraseñas SHA-256 simples del ZIP original después de un acceso correcto.
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${salt}:${password}`));
  if (!secureEqual(toHex(new Uint8Array(digest)), storedHash)) return false;
  const upgradedSalt = newSalt();
  const upgradedHash = await hashPassword(password, upgradedSalt);
  await supabaseRequest(config, `/rest/v1/app_users?id=eq.${encodeURIComponent(user.id)}`, {
    method: "PATCH",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify({ password_hash: `pbkdf2-sha256$${PBKDF2_ITERATIONS}$${upgradedHash}`, password_salt: upgradedSalt }),
  });
  return true;
}

async function onRequestGet({ request, env }) {
  return json({ user: await readSession(request, env) }, 200, { "Cache-Control": "no-store" });
}

async function onRequestPost({ request, env }) {
  if (!isSameOrigin(request)) return json({ error: "Origen de solicitud no permitido." }, 403);
  let body;
  try {
    const raw = await request.text();
    if (raw.length > 10000) return json({ error: "La solicitud es demasiado grande." }, 413);
    body = JSON.parse(raw);
  } catch {
    return json({ error: "Solicitud JSON inválida." }, 400);
  }

  const action = body?.action === "register" ? "register" : body?.action === "login" ? "login" : "";
  const username = String(body?.username || "").trim().toLowerCase();
  const password = String(body?.password || "");
  if (!action) return json({ error: "Acción de autenticación inválida." }, 400);
  if (!/^[a-z0-9._@-]{2,40}$/.test(username)) return json({ error: "El usuario debe tener entre 2 y 40 caracteres válidos." }, 400);
  if (password.length > 128 || (action === "register" && password.length < 8) || (action === "login" && password.length < 1)) {
    return json({ error: action === "register" ? "La contraseña debe tener entre 8 y 128 caracteres." : "Usuario o contraseña incorrectos." }, 400);
  }

  try {
    const config = getSupabaseConfig(env);
    let user = await findUser(config, username);
    if (action === "register") {
      if (user) return json({ error: "Ese usuario ya existe. Inicia sesión." }, 409);
      const salt = newSalt();
      const passwordHash = await hashPassword(password, salt);
      const created = await supabaseRequest(config, "/rest/v1/app_users", {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({ username, password_hash: `pbkdf2-sha256$${PBKDF2_ITERATIONS}$${passwordHash}`, password_salt: salt, session_code: generateSessionCode() }),
      });
      if (!Array.isArray(created) || !created[0]?.id) return json({ error: "No se pudo registrar la cuenta." }, 502);
      user = created[0];
    } else if (!user || !(await verifyPassword(config, user, password))) {
      return json({ error: "Usuario o contraseña incorrectos." }, 401);
    }

    const safeUser = publicUser(user);
    return json({ user: safeUser }, 200, {
      "Set-Cookie": await createSessionCookie(safeUser, request, env),
      "Cache-Control": "no-store",
    });
  } catch (error) {
    if (error.status === 409) return json({ error: "Ese usuario ya existe. Inicia sesión." }, 409);
    console.error("Authentication request failed:", error.message);
    return json({ error: "No se pudo completar la autenticación. Revisa la configuración del servidor." }, 503);
  }
}

async function onRequestDelete({ request, env }) {
  if (!isSameOrigin(request)) return json({ error: "Origen de solicitud no permitido." }, 403);
  return json({ ok: true }, 200, { "Set-Cookie": clearSessionCookie(request, env), "Cache-Control": "no-store" });
}

export async function onRequest({ request, env }) {
  if (request.method === "GET") return onRequestGet({ request, env });
  if (request.method === "POST") return onRequestPost({ request, env });
  if (request.method === "DELETE") return onRequestDelete({ request, env });
  return json({ error: "Método no permitido." }, 405, { Allow: "GET, POST, DELETE" });
}
