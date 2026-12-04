export function getSupabaseConfig(env = {}) {
  const url = String(env.SUPABASE_URL || "").trim().replace(/\/$/, "");
  const key = String(env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  if (!url || !key) throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required.");
  if (!/^https:\/\//i.test(url)) throw new Error("SUPABASE_URL must use HTTPS.");
  return { url, headers: { "Content-Type": "application/json", apikey: key, Authorization: `Bearer ${key}` } };
}

export async function supabaseRequest(config, path, options = {}) {
  const headers = new Headers(config.headers);
  new Headers(options.headers || {}).forEach((value, name) => headers.set(name, value));
  const response = await fetch(`${config.url}${path}`, { ...options, headers });
  const text = await response.text();
  let data = null;
  if (text) { try { data = JSON.parse(text); } catch { data = null; } }
  if (!response.ok) {
    const error = new Error("Supabase request failed.");
    error.status = response.status;
    error.data = data;
    throw error;
  }
  return data;
}
