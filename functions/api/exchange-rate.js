import { isSameOrigin } from "../_shared/session.js";

const json = (data, status = 200, headers = {}) => Response.json(data, { status, headers });
const validCurrency = (value) => /^[A-Z]{3}$/.test(value);

export async function onRequestGet({ request }) {
  if (!isSameOrigin(request)) return json({ error: "Origen de solicitud no permitido." }, 403);

  const url = new URL(request.url);
  const base = String(url.searchParams.get("from") || "").toUpperCase();
  const quote = String(url.searchParams.get("to") || "").toUpperCase();
  if (!validCurrency(base) || !validCurrency(quote)) return json({ error: "Selecciona dos monedas válidas." }, 400);
  if (base === quote) return json({ base, quote, rate: 1, date: new Date().toISOString().slice(0, 10), provider: "Assemblai" }, 200, { "Cache-Control": "public, max-age=3600" });

  try {
    const response = await fetch(`https://api.frankfurter.dev/v2/rate/${base.toLowerCase()}/${quote.toLowerCase()}`, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(8000),
    });
    const data = await response.json();
    if (!response.ok || !Number.isFinite(Number(data.rate))) {
      return json({ code: "RATE_UNAVAILABLE", error: "No hay una tasa de referencia disponible para esta moneda. El precio original se conserva." }, 422);
    }
    return json({ base: data.base || base, quote: data.quote || quote, rate: Number(data.rate), date: data.date, provider: "Frankfurter · frankfurter.dev" }, 200, {
      "Cache-Control": "public, max-age=21600, s-maxage=21600",
    });
  } catch {
    return json({ code: "RATE_UNAVAILABLE", error: "No se pudo consultar el tipo de cambio. El precio original se conserva." }, 502);
  }
}

export async function onRequest({ request }) {
  if (request.method === "GET") return onRequestGet({ request });
  return json({ error: "Método no permitido." }, 405);
}
