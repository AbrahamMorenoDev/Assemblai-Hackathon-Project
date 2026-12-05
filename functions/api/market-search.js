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

const countryCodes = new Map([
  ["argentina", "ar"], ["australia", "au"], ["austria", "at"], ["bolivia", "bo"], ["brazil", "br"], ["brasil", "br"],
  ["belgium", "be"], ["belgica", "be"], ["china", "cn"], ["south korea", "kr"], ["corea del sur", "kr"],
  ["canada", "ca"], ["chile", "cl"], ["china", "cn"], ["colombia", "co"], ["costa rica", "cr"],
  ["cuba", "cu"], ["dominican republic", "do"], ["republica dominicana", "do"], ["ecuador", "ec"],
  ["el salvador", "sv"], ["france", "fr"], ["francia", "fr"], ["germany", "de"], ["alemania", "de"],
  ["guatemala", "gt"], ["honduras", "hn"], ["india", "in"], ["indonesia", "id"], ["ireland", "ie"], ["irlanda", "ie"], ["italy", "it"],
  ["italia", "it"], ["japan", "jp"], ["japon", "jp"], ["kenya", "ke"], ["mexico", "mx"], ["morocco", "ma"], ["marruecos", "ma"], ["netherlands", "nl"],
  ["paises bajos", "nl"], ["nicaragua", "ni"], ["panama", "pa"], ["paraguay", "py"], ["peru", "pe"],
  ["portugal", "pt"], ["puerto rico", "pr"], ["saudi arabia", "sa"], ["arabia saudita", "sa"], ["singapore", "sg"], ["singapur", "sg"],
  ["south africa", "za"], ["sudafrica", "za"], ["spain", "es"], ["espana", "es"], ["switzerland", "ch"], ["suiza", "ch"], ["sweden", "se"], ["suecia", "se"],
  ["new zealand", "nz"], ["nueva zelanda", "nz"], ["norway", "no"], ["noruega", "no"], ["denmark", "dk"], ["dinamarca", "dk"], ["poland", "pl"], ["polonia", "pl"],
  ["turkey", "tr"], ["turkiye", "tr"], ["thailand", "th"], ["tailandia", "th"], ["philippines", "ph"], ["filipinas", "ph"],
  ["egypt", "eg"], ["egipto", "eg"], ["nigeria", "ng"], ["united arab emirates", "ae"], ["emiratos arabes unidos", "ae"], ["united kingdom", "gb"],
  ["reino unido", "gb"], ["uk", "gb"], ["united states", "us"], ["united states of america", "us"],
  ["estados unidos", "us"], ["usa", "us"], ["uruguay", "uy"], ["venezuela", "ve"],
]);

const countryCurrencies = {
  ae: "AED", ar: "ARS", at: "EUR", au: "AUD", be: "EUR", bo: "BOB", br: "BRL", ca: "CAD", ch: "CHF", cl: "CLP", cn: "CNY", co: "COP", cr: "CRC",
  de: "EUR", dk: "DKK", do: "DOP", ec: "USD", eg: "EGP", es: "EUR", fr: "EUR", gb: "GBP", gt: "GTQ", hn: "HNL",
  id: "IDR", ie: "EUR", in: "INR", it: "EUR", jp: "JPY", ke: "KES", kr: "KRW", ma: "MAD", mx: "MXN", ng: "NGN", ni: "NIO", nl: "EUR", no: "NOK", nz: "NZD", pa: "USD", pe: "PEN",
  fi: "EUR", gr: "EUR", ph: "PHP", pl: "PLN", pt: "EUR", py: "PYG", sa: "SAR", se: "SEK", sg: "SGD", si: "EUR", sk: "EUR", sv: "USD", th: "THB", tr: "TRY", us: "USD", uy: "UYU", ve: "VES", za: "ZAR",
};
const supportedCountryCodes = new Set([...countryCodes.values(), "ae", "at", "be", "ch", "cn", "dk", "eg", "fi", "gr", "id", "ke", "kr", "ma", "ng", "no", "nz", "ph", "pl", "se", "sg", "si", "sk", "th", "tr", "za"]);

function normalizeLocationText(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function resolveSearchRegion(value) {
  const parts = String(value || "Ecuador").split(",").map((part) => part.trim()).filter(Boolean);
  const full = normalizeLocationText(value);
  let country = parts.at(-1) || "Ecuador";
  let cityParts = parts.slice(0, -1);
  let code = countryCodes.get(normalizeLocationText(country));

  if (!code) {
    const codeCandidate = normalizeLocationText(country);
    if (/^[a-z]{2}$/.test(codeCandidate)) code = codeCandidate;
  }

  if (!code) {
    const matchingCountry = [...countryCodes.entries()]
      .sort(([left], [right]) => right.length - left.length)
      .find(([name]) => full === name || full.endsWith(` ${name}`));
    if (matchingCountry) {
      code = matchingCountry[1];
      const cityText = full.slice(0, full.length - matchingCountry[0].length).trim().replace(/,$/, "").trim();
      cityParts = cityText ? [cityText] : [];
    }
  }

  return {
    gl: code || "ec",
    location: code && cityParts.length ? cityParts.join(",") : (code ? "" : parts.join(",")),
  };
}

function safeProviderDetail(value, apiKey) {
  return String(value || "")
    .replaceAll(apiKey, "[clave oculta]")
    .replace(/api_key\s*[=:]\s*[^&\s]+/gi, "api_key=[oculta]")
    .replace(/<[^>]*>/g, " ")
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 220);
}

function providerFailure(status, detail = "") {
  if (status === 401) {
    return { code: "PROVIDER_AUTH", error: "La clave de búsqueda configurada en Cloudflare no es válida. Revisa el secreto SERPAPI_API_KEY." };
  }
  if (status === 403) {
    return { code: "PROVIDER_FORBIDDEN", error: "La cuenta de búsqueda no tiene permiso para consultar precios. Revisa el estado de SerpApi." };
  }
  if (status === 429) {
    return { code: "PROVIDER_QUOTA", error: "Se alcanzó el límite de búsquedas de SerpApi. Revisa la cuota y el límite horario de la cuenta." };
  }
  if (status === 400) {
    return {
      code: "PROVIDER_REQUEST",
      error: detail ? `SerpApi rechazó la solicitud: ${detail}` : "SerpApi rechazó los parámetros de búsqueda. Revisa la ciudad, el país y el término del material.",
    };
  }
  return { code: "PROVIDER_UNAVAILABLE", error: "SerpApi no pudo completar la búsqueda en este momento. Inténtalo de nuevo más tarde." };
}

export async function onRequestGet({ request, env }) {
  if (!isSameOrigin(request)) return json({ error: "Origen de solicitud no permitido." }, 403);

  const apiKey = String(env.SERPAPI_API_KEY || "").trim();
  if (!apiKey) return json({ code: "CONFIG_MISSING", error: "El buscador requiere configurar el secreto SERPAPI_API_KEY en Cloudflare." }, 503);

  const url = new URL(request.url);
  const query = String(url.searchParams.get("q") || "").trim().replace(/\s+/g, " ");
  const country = String(url.searchParams.get("country") || "").trim().toLowerCase();
  const city = String(url.searchParams.get("city") || "").trim().replace(/[\r\n]/g, " ").slice(0, 80);
  const legacyLocation = String(url.searchParams.get("location") || "Ecuador").trim().replace(/[\r\n]/g, " ").slice(0, 100);
  if (query.length < 2 || query.length > 120) return json({ error: "Escribe un material de entre 2 y 120 caracteres." }, 400);
  const region = supportedCountryCodes.has(country)
    ? { gl: country, location: city }
    : resolveSearchRegion(legacyLocation);
  const currency = countryCurrencies[region.gl] || "USD";

  const upstreamUrl = new URL("https://serpapi.com/search.json");
  const upstreamParams = new URLSearchParams({
    engine: "google",
    tbm: "shop",
    q: query + " construcción",
    google_domain: "google.com",
    gl: region.gl,
    hl: "es",
    api_key: apiKey,
  });
  if (region.location) upstreamParams.set("location", region.location);
  upstreamUrl.search = upstreamParams.toString();

  try {
    const upstream = await fetch(upstreamUrl, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(15000) });
    let data;
    try {
      data = await upstream.json();
    } catch {
      console.error("[market-search] SerpApi returned a non-JSON response", { status: upstream.status });
      return json(providerFailure(upstream.status >= 400 ? upstream.status : 502), 502);
    }

    if (!upstream.ok) {
      const detail = safeProviderDetail(data.error, apiKey);
      console.error("[market-search] SerpApi request failed", { status: upstream.status, detail });
      return json(providerFailure(upstream.status, detail), 502);
    }

    if (data.search_metadata?.status === "Error") {
      const detail = safeProviderDetail(data.error, apiKey);
      console.error("[market-search] SerpApi search processing failed", { status: upstream.status, searchStatus: data.search_metadata.status, detail });
      return json({ code: "PROVIDER_SEARCH", error: detail ? `SerpApi no pudo completar la búsqueda: ${detail}` : providerFailure(502).error }, 502);
    }

    const offers = (Array.isArray(data.shopping_results) ? data.shopping_results : [])
      .map((item) => ({
        title: String(item.title || "Producto sin nombre").slice(0, 220),
        store: String(item.source || "Tienda no identificada").slice(0, 100),
        price: Number(item.extracted_price),
        currency,
        link: safeProductLink(item.product_link || item.link),
        delivery: String(item.delivery || "").slice(0, 160),
      }))
      .filter((item) => Number.isFinite(item.price) && item.price > 0)
      .sort((left, right) => left.price - right.price)
      .slice(0, 30);

    const prices = offers.map((offer) => offer.price);
    return json({
      query,
      location: [city, country ? country.toUpperCase() : legacyLocation].filter(Boolean).join(", ") || "Ecuador",
      country: region.gl,
      currency,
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
