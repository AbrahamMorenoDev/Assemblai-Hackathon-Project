import { isSameOrigin } from "../_shared/session.js";

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const DEFAULT_MODEL = "openai/gpt-oss-20b";
const json = (data, status = 200) => Response.json(data, { status });

export async function onRequestOptions() {
  return new Response(null, { status: 204 });
}

export async function onRequestPost({ request, env }) {
  if (!isSameOrigin(request)) return json({ error: "Origen de solicitud no permitido." }, 403);
  const apiKey = (env.GROQ_API_KEY || "").trim();
  if (!apiKey) return json({ error: "GROQ_API_KEY not configured" }, 500);

  try {
    const raw = await request.text();
    if (raw.length > 100000) return json({ error: "La solicitud es demasiado grande." }, 413);
    const body = JSON.parse(raw);
    const messages = Array.isArray(body?.messages) ? body.messages.slice(-10).filter((message) =>
      message && ["system", "user", "assistant"].includes(message.role) &&
      typeof message.content === "string" && message.content.length <= 12000
    ) : [];
    if (!messages.length) return json({ error: "Missing messages" }, 400);

    const upstream = await fetch(GROQ_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + apiKey,
      },
      body: JSON.stringify({
        model: env.GROQ_MODEL || DEFAULT_MODEL,
        temperature: 0.4,
        max_tokens: 600,
        messages,
      }),
    });
    const data = await upstream.json();
    if (!upstream.ok) {
      return json({ error: data?.error?.message || "Upstream HTTP " + upstream.status }, upstream.status);
    }
    return json(data);
  } catch {
    return json({ error: "Chat service error" }, 500);
  }
}

export async function onRequest({ request, env }) {
  if (request.method === "POST") return onRequestPost({ request, env });
  if (request.method === "OPTIONS") return onRequestOptions();
  return json({ error: "Method not allowed" }, 405);
}
