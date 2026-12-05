import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

const root = process.cwd();
const publicRoot = resolve(root, "dist");
const maxRequestBytes = 1024 * 1024;
const apiRoutes = new Map([
  ["/api/auth", "./functions/api/auth.js"],
  ["/api/chat", "./functions/api/chat.js"],
  ["/api/config", "./functions/api/config.js"],
  ["/api/market-search", "./functions/api/market-search.js"],
  ["/api/projects", "./functions/api/projects.js"],
]);
const contentTypes = new Map([
  [".html", "text/html; charset=utf-8"], [".css", "text/css; charset=utf-8"],
  [".js", "text/javascript; charset=utf-8"], [".mjs", "text/javascript; charset=utf-8"],
  [".png", "image/png"], [".jpg", "image/jpeg"], [".jpeg", "image/jpeg"],
  [".webp", "image/webp"], [".svg", "image/svg+xml"], [".ico", "image/x-icon"],
  [".woff2", "font/woff2"], [".mp4", "video/mp4"],
]);
const secureHeaders = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "DENY",
};

async function collectBody(request) {
  const length = Number(request.headers["content-length"] || 0);
  if (length > maxRequestBytes) throw Object.assign(new Error("Request too large"), { status: 413 });
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > maxRequestBytes) throw Object.assign(new Error("Request too large"), { status: 413 });
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function toWebRequest(request) {
  const headers = new Headers();
  for (const key of ["accept", "authorization", "content-type", "cookie", "origin", "x-forwarded-proto"]) {
    const value = request.headers[key];
    if (typeof value === "string") headers.set(key, value);
  }
  const forwardedProto = String(request.headers["x-forwarded-proto"] || "http").split(",")[0].trim();
  const proto = forwardedProto === "https" ? "https" : "http";
  const host = request.headers.host || "localhost";
  const url = `${proto}://${host}${request.url || "/"}`;
  const method = String(request.method || "GET").toUpperCase();
  const body = method === "GET" || method === "HEAD" ? undefined : await collectBody(request);
  return new Request(url, { method, headers, ...(body ? { body, duplex: "half" } : {}) });
}

function send(response, status, headers, body) {
  response.writeHead(status, { ...secureHeaders, ...headers });
  response.end(body);
}

async function serveApi(request, response, pathname) {
  const file = apiRoutes.get(pathname);
  const moduleUrl = pathToFileURL(resolve(root, file));
  const { onRequest } = await import(moduleUrl.href);
  const webRequest = await toWebRequest(request);
  const result = await onRequest({ request: webRequest, env: process.env, params: {} });
  const headers = {};
  result.headers.forEach((value, key) => { headers[key] = value; });
  send(response, result.status, headers, Buffer.from(await result.arrayBuffer()));
}

function resolvePublicFile(pathname) {
  const decoded = decodeURIComponent(pathname);
  if (decoded.includes("\0") || decoded.split("/").some((part) => part.startsWith("."))) return null;
  const candidate = resolve(publicRoot, `.${decoded === "/" ? "/index.html" : decoded}`);
  if (candidate !== publicRoot && !candidate.startsWith(`${publicRoot}${sep}`)) return null;
  if (!contentTypes.has(extname(candidate).toLowerCase())) return null;
  return candidate;
}

async function serveStatic(request, response, pathname) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return send(response, 405, { Allow: "GET, HEAD", "Content-Type": "text/plain; charset=utf-8" }, "Method not allowed");
  }
  let file;
  try { file = resolvePublicFile(pathname); } catch { file = null; }
  if (!file) return send(response, 404, { "Content-Type": "text/plain; charset=utf-8" }, "Not found");

  try {
    const data = await readFile(file);
    const isPage = extname(file).toLowerCase() === ".html";
    send(response, 200, {
      "Content-Type": contentTypes.get(extname(file).toLowerCase()),
      "Cache-Control": isPage ? "no-store" : "public, max-age=3600",
    }, request.method === "HEAD" ? undefined : data);
  } catch {
    send(response, 404, { "Content-Type": "text/plain; charset=utf-8" }, "Not found");
  }
}

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url || "/", "http://localhost");
    if (apiRoutes.has(url.pathname)) return await serveApi(request, response, url.pathname);
    return await serveStatic(request, response, url.pathname);
  } catch (error) {
    const status = error.status === 413 ? 413 : 500;
    if (status === 413) return send(response, 413, { "Content-Type": "application/json; charset=utf-8" }, JSON.stringify({ error: "La solicitud es demasiado grande." }));
    console.error("Request failed:", error.message);
    return send(response, 500, { "Content-Type": "application/json; charset=utf-8" }, JSON.stringify({ error: "Error interno del servidor." }));
  }
});

const port = Number(process.env.PORT) || 8080;
server.listen(port, "0.0.0.0", () => console.log(`Assemblai listening on ${port}`));
