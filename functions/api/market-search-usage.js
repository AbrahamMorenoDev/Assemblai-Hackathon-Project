import { isSameOrigin, readSession } from "../_shared/session.js";
import { getSupabaseConfig, supabaseRequest } from "../_shared/supabase.js";

const json = (data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store"}});
const LIMIT=20;

export async function onRequestGet({request,env}) {
  if(!isSameOrigin(request))return json({error:"Origen de solicitud no permitido."},403);
  const session=await readSession(request,env);
  if(!session)return json({code:"LOGIN_REQUIRED",error:"Inicia sesión para consultar tus búsquedas gratuitas."},401);
  try {
    const config=getSupabaseConfig(env);
    const rows=await supabaseRequest(config,"/rest/v1/material_search_usage?user_id=eq."+encodeURIComponent(session.id)+"&select=searches_used");
    const used=Number(Array.isArray(rows)&&rows[0]?.searches_used||0);
    return json({searchesUsed:used,searchesRemaining:Math.max(0,LIMIT-used),searchLimit:LIMIT});
  } catch(error) {
    if(error&&error.status===404)return json({code:"SEARCH_LIMIT_SETUP_REQUIRED",error:"Aplica supabase/material-search-quota.sql para activar el contador gratuito."},503);
    console.error("[market-search-usage] Supabase request failed",{status:error.status||0});
    return json({code:"SEARCH_LIMIT_UNAVAILABLE",error:"No se pudo consultar tu contador. Inténtalo más tarde."},503);
  }
}

export async function onRequest({request,env}) { if(request.method==="GET")return onRequestGet({request,env});return json({error:"Método no permitido."},405); }
