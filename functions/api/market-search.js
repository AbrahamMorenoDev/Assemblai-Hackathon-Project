import { isSameOrigin } from "../_shared/session.js";

const json = (data, status = 200) => Response.json(data, { status });

function median(values) {
  const sorted = values.slice().sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function safeProductLink(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}

export async function onRequestGet({ request, env }) {
  if (!isSameOrigin(request)) return json({ error: "Origen de solicitud no permitido." }, 403);

  const apiKey = String(env.SERPAPI_API_KEY || "").trim();
  if (!apiKey) return json({ code: "CONFIG_MISSING", error: "El buscador requiere configurar el secreto SERPAPI_API_KEY en Cloudflare." }, 503);

  const url = new URL(request.url);
  const query = String(url.searchParams.get("q") || "").trim().replace(/\s+/g, " ");
  const location = String(url.searchParams.get("location") || "Ecuador").trim().replace(/[\r\n]/g, " ").slice(0, 100);
  if (query.length < 2 || query.length > 120) return json({ error: "Escribe un material de entre 2 y 120 caracteres." }, 400);

  const upstreamUrl = new URL("https://serpapi.com/search.json");
  upstreamUrl.search = new URLSearchParams({
    engine: "google_shopping",
    q: query + " construcción",
    location: location || "Ecuador",
    google_domain: "google.com",
    gl: "ec",
    hl: "es-419",
    api_key: apiKey,
  }).toString();

  try {
    const upstream = await fetch(upstreamUrl, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(15000) });
    const data = await upstream.json();
    if (!upstream.ok || data.error) {
      return json({ error: "El proveedor de búsqueda no pudo completar la consulta. Inténtalo de nuevo más tarde." }, 502);
    }

    const offers = (Array.isArray(data.shopping_results) ? data.shopping_results : [])
      .map((item) => ({
        title: String(item.title || "Producto sin nombre").slice(0, 220),
        store: String(item.source || "Tienda no identificada").slice(0, 100),
        price: Number(item.extracted_price),
        currency: "USD",
        link: safeProductLink(item.product_link || item.link),
        delivery: String(item.delivery || "").slice(0, 160),
      }))
      .filter((item) => Number.isFinite(item.price) && item.price > 0)
      .sort((left, right) => left.price - right.price)
      .slice(0, 30);

    const prices = offers.map((offer) => offer.price);
    return json({
      query,
      location: location || "Ecuador",
      currency: "USD",
      median: prices.length ? median(prices) : null,
      low: prices.length ? Math.min(...prices) : null,
      high: prices.length ? Math.max(...prices) : null,
      offerCount: offers.length,
      offers,
      checkedAt: new Date().toISOString(),
      provider: "Google Shopping · SerpApi",
    });
  } catch (error) {
    const timedOut = error && (error.name === "TimeoutError" || error.name === "AbortError");
    return json({ error: timedOut ? "La búsqueda tardó demasiado. Vuelve a intentarlo." : "No se pudo conectar con el proveedor de búsqueda." }, 502);
  }
}

export async function onRequest({ request, env }) {
  if (request.method === "GET") return onRequestGet({ request, env });
  return json({ error: "Método no permitido." }, 405);
}
