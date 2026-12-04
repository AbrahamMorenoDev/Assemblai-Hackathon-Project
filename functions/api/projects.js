import { getSupabaseConfig, supabaseRequest } from "../_shared/supabase.js";
import { isSameOrigin, readSession } from "../_shared/session.js";

const json = (data, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
const PROJECT_FIELDS = "*,project_activities(*),project_materials(*),daily_reports(*)";
const asNumber = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
};

async function readBody(request) {
  try {
    const raw = await request.text();
    if (raw.length > 500000) return { error: "La solicitud es demasiado grande.", status: 413 };
    return { body: JSON.parse(raw) };
  } catch {
    return { error: "Solicitud JSON inválida.", status: 400 };
  }
}

async function onRequestGet({ request, env }) {
  const user = await readSession(request, env);
  if (!user) return json({ error: "Inicia sesión para consultar tus obras." }, 401);
  try {
    const config = getSupabaseConfig(env);
    const projects = await supabaseRequest(config, `/rest/v1/projects?select=${PROJECT_FIELDS}&username=eq.${encodeURIComponent(user.username)}&order=updated_at.desc&limit=100`);
    return json({ projects: Array.isArray(projects) ? projects : [] });
  } catch (error) {
    console.error("Project list failed:", error.message);
    return json({ error: "No se pudieron cargar las obras." }, 503);
  }
}

async function replaceChildren(config, table, projectId, rows) {
  const filter = encodeURIComponent(projectId);
  await supabaseRequest(config, `/rest/v1/${table}?project_id=eq.${filter}`, {
    method: "DELETE",
    headers: { Prefer: "return=minimal" },
  });
  if (rows.length) {
    await supabaseRequest(config, `/rest/v1/${table}`, {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify(rows),
    });
  }
}

async function onRequestPost({ request, env }) {
  if (!isSameOrigin(request)) return json({ error: "Origen de solicitud no permitido." }, 403);
  const user = await readSession(request, env);
  if (!user) return json({ error: "Inicia sesión antes de guardar una obra." }, 401);
  const parsed = await readBody(request);
  if (parsed.error) return json({ error: parsed.error }, parsed.status);

  const body = parsed.body || {};
  const project = body.project || {};
  const clientId = String(body.id || "").trim();
  const name = String(project.name || "").trim();
  if (!clientId || clientId.length > 120 || !name || name.length > 160) {
    return json({ error: "El proyecto necesita un identificador y un nombre válido." }, 400);
  }
  if (project.sampleKey) return json({ skipped: true, reason: "Las obras de muestra son de solo lectura." });

  const tasks = Array.isArray(body.tasks) ? body.tasks.slice(0, 200) : [];
  const materials = Array.isArray(body.materials) ? body.materials.slice(0, 200) : [];
  const logs = Array.isArray(body.logs) ? body.logs.slice(-365) : [];

  try {
    const config = getSupabaseConfig(env);
    const userFilter = `username=eq.${encodeURIComponent(user.username)}`;
    const existing = await supabaseRequest(config, `/rest/v1/projects?client_id=eq.${encodeURIComponent(clientId)}&${userFilter}&select=id&limit=1`);
    const payload = {
      client_id: clientId,
      username: user.username,
      user_id: user.id,
      session_code: user.session_code || null,
      name,
      type: String(project.type || "Vivienda nueva").slice(0, 100),
      location: String(project.location || "").slice(0, 200),
      area: asNumber(project.area),
      area_unit: String(project.areaUnit || "m²").slice(0, 24),
      scope: String(project.scope || "").slice(0, 5000),
      start_date: project.start || null,
      estimated_end_date: project.endDate || null,
      client_name: String(project.clientName || "").slice(0, 200),
      contractor_name: String(project.contractor || "").slice(0, 200),
      director_name: String(project.director || "").slice(0, 200),
      crew: Math.max(0, Math.round(asNumber(project.crew))),
      hours: asNumber(project.hours),
      currency: String(project.currency || "USD").slice(0, 8),
      labor_rate: asNumber(project.laborRate),
      budget: asNumber(project.budget),
      personnel: Array.isArray(project.personnel) ? project.personnel.slice(0, 100).map((member) => ({
        role: String(member?.role || "").slice(0, 120),
        quantity: Math.max(0, Math.round(asNumber(member?.quantity))),
      })).filter((member) => member.role || member.quantity > 0) : [],
      is_sample: false,
      updated_at: new Date().toISOString(),
    };

    const saved = Array.isArray(existing) && existing[0]?.id
      ? await supabaseRequest(config, `/rest/v1/projects?id=eq.${encodeURIComponent(existing[0].id)}&${userFilter}`, {
        method: "PATCH",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify(payload),
      })
      : await supabaseRequest(config, "/rest/v1/projects", {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify(payload),
      });

    if (!Array.isArray(saved) || !saved[0]?.id) return json({ error: "No se pudo guardar el proyecto." }, 502);
    const projectId = saved[0].id;
    await replaceChildren(config, "project_activities", projectId, tasks.filter((task) => task && typeof task === "object").map((task) => ({
      project_id: projectId,
      name: String(task.name || "Actividad").slice(0, 160),
      qty: asNumber(task.qty),
      unit: String(task.unit || "unid.").slice(0, 24),
      rate: asNumber(task.rate),
      done: asNumber(task.done),
    })));
    await replaceChildren(config, "project_materials", projectId, materials.filter((material) => material && typeof material === "object").map((material) => ({
      project_id: projectId,
      name: String(material.name || "Material").slice(0, 160),
      qty: asNumber(material.qty),
      unit: String(material.unit || "unid.").slice(0, 24),
      price: asNumber(material.price),
      stock: asNumber(material.stock),
    })));
    await replaceChildren(config, "daily_reports", projectId, logs.filter((log) => log && typeof log === "object").map((log) => ({
      project_id: projectId,
      report_date: log.date || new Date().toISOString().slice(0, 10),
      task_name: String(log.task || "Jornada de obra").slice(0, 160),
      qty: asNumber(log.qty),
      unit: String(log.unit || "").slice(0, 24),
      people: Math.max(0, Math.round(asNumber(log.people))),
      hours: asNumber(log.hours),
      cost: asNumber(log.cost),
      cost_breakdown: log.costBreakdown && typeof log.costBreakdown === "object" ? log.costBreakdown : {},
      notes: String(log.notes || "").slice(0, 5000),
      consumed: log.consumed && typeof log.consumed === "object" ? log.consumed : {},
    })));

    return json({ ok: true, projectId, updatedAt: saved[0].updated_at || null });
  } catch (error) {
    console.error("Project save failed:", error.message);
    return json({ error: "No se pudieron sincronizar los cambios de la obra." }, 503);
  }
}

export async function onRequest({ request, env }) {
  if (request.method === "GET") return onRequestGet({ request, env });
  if (request.method === "POST") return onRequestPost({ request, env });
  return json({ error: "Método no permitido." }, 405);
}
