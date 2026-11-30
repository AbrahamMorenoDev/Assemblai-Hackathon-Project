const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const DEFAULT_MODEL = "openai/gpt-oss-20b";

export default async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204 });
  }
  if (req.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  const apiKey = (process.env.GROQ_API_KEY || "").trim();
  if (!apiKey) {
    return Response.json({ error: "GROQ_API_KEY not configured" }, { status: 500 });
  }

  try {
    const body = await req.json();
    const messages = Array.isArray(body?.messages) ? body.messages.slice(-10) : [];
    if (!messages.length) {
      return Response.json({ error: "Missing messages" }, { status: 400 });
    }

    const upstream = await fetch(GROQ_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: process.env.GROQ_MODEL || DEFAULT_MODEL,
        temperature: 0.4,
        max_tokens: 600,
        messages,
      }),
    });

    const data = await upstream.json();
    if (!upstream.ok) {
      return Response.json(
        { error: data?.error?.message || `Upstream HTTP ${upstream.status}` },
        { status: upstream.status }
      );
    }

    return Response.json(data, { status: 200 });
  } catch (err) {
    return Response.json({ error: "Chat service error" }, { status: 500 });
  }
};
