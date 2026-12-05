import { isSameOrigin, readSession } from "../_shared/session.js";
import { getSupabaseConfig, supabaseRequest } from "../_shared/supabase.js";

const LIMIT = 20;
const json = (data, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
const supportedCountryCodes = new Set("ai ar aw au at be bm br io ca ky cl cx cc co cz dk fk fi fr gf pf tf de gr gp hm hk hu in id ie il it jp kr my mq yt mx ms nl nc nz nf no ph pl pt re ro ru pm sa sg sk za gs es se ch tw th tk tr tc ua ae uk gb us vn vg wf".split(" "));
const currencies = { ai:"XCD",ar:"ARS",aw:"AWG",au:"AUD",at:"EUR",be:"EUR",bm:"BMD",br:"BRL",io:"USD",ca:"CAD",ky:"KYD",cl:"CLP",cx:"AUD",cc:"AUD",co:"COP",cz:"CZK",dk:"DKK",fk:"FKP",fi:"EUR",fr:"EUR",gf:"EUR",pf:"XPF",tf:"EUR",de:"EUR",gr:"EUR",gp:"EUR",hm:"AUD",hk:"HKD",hu:"HUF",in:"INR",id:"IDR",ie:"EUR",il:"ILS",it:"EUR",jp:"JPY",kr:"KRW",my:"MYR",mq:"EUR",yt:"EUR",mx:"MXN",ms:"XCD",nl:"EUR",nc:"XPF",nz:"NZD",nf:"AUD",no:"NOK",ph:"PHP",pl:"PLN",pt:"EUR",re:"EUR",ro:"RON",ru:"RUB",pm:"EUR",sa:"SAR",sg:"SGD",sk:"EUR",za:"ZAR",gs:"GBP",es:"EUR",se:"SEK",ch:"CHF",tw:"TWD",th:"THB",tk:"NZD",tr:"TRY",tc:"USD",ua:"UAH",ae:"AED",uk:"GBP",gb:"GBP",us:"USD",vn:"VND",vg:"USD",wf:"XPF" };

function median(values) { const sorted = values.slice().sort((a,b)=>a-b), mid=Math.floor(sorted.length/2); return sorted.length%2?sorted[mid]:(sorted[mid-1]+sorted[mid])/2; }
function safeProductLink(value) { try { const url=new URL(value); return url.protocol==="https:"?url.href:""; } catch { return ""; } }
function normalize(value) { return String(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/([0-9])([a-z])/g,"$1 $2").replace(/[^a-z0-9]+/g," ").trim(); }
const STOPWORDS = new Set("de del la el los las para por con sin y en un una kg g mm cm m saco bolsa unidad unidades marca tipo color precio construccion".split(" "));
function similarity(query,title) {
  const q=normalize(query).split(/\s+/).filter(t=>t.length>1&&!STOPWORDS.has(t)), words=normalize(title).split(/\s+/).filter(Boolean);
  if(!q.length||!words.length)return 0;
  let hits=0; for(const token of q) if(words.some(word=>word===token||word.startsWith(token)&&token.length>=4||token.startsWith(word)&&word.length>=4))hits++;
  const coverage=hits/q.length, precision=hits/Math.max(1,words.length);
  return Math.round(Math.min(100,coverage*82+precision*18));
}
function safeProviderDetail(value, apiKey) { return String(value||"").replaceAll(apiKey,"[clave oculta]").replace(/api_key\s*[=:]\s*[^&\s]+/gi,"api_key=[oculta]").replace(/<[^>]*>/g," ").replace(/[\u0000-\u001f\u007f]+/g," ").replace(/\s+/g," ").trim().slice(0,220); }
function providerFailure(status, detail="") {
  if(status===401)return {code:"PROVIDER_AUTH",error:"La clave de búsqueda configurada en Cloudflare no es válida. Revisa SERPAPI_API_KEY."};
  if(status===403)return {code:"PROVIDER_FORBIDDEN",error:"La cuenta de búsqueda no tiene permiso para consultar precios. Revisa SerpApi."};
  if(status===429)return {code:"PROVIDER_QUOTA",error:"Se alcanzó la cuota de búsquedas de SerpApi. Inténtalo más tarde."};
  if(status===400)return {code:"PROVIDER_REQUEST",error:detail?`SerpApi rechazó la solicitud: ${detail}`:"SerpApi rechazó el país o el término del material."};
  return {code:"PROVIDER_UNAVAILABLE",error:"SerpApi no pudo completar la búsqueda en este momento. Inténtalo más tarde."};
}
async function reserve(config,userId) {
  const rows=await supabaseRequest(config,"/rest/v1/rpc/reserve_material_search",{method:"POST",headers:{Prefer:"return=representation"},body:JSON.stringify({p_user_id:userId})});
  const row=Array.isArray(rows)?rows[0]:rows;
  if(!row||typeof row.allowed!=="boolean")throw new Error("Quota migration is missing or returned an invalid response.");
  return row;
}
async function refund(config,userId) {
  try { await supabaseRequest(config,"/rest/v1/rpc/refund_material_search",{method:"POST",body:JSON.stringify({p_user_id:userId})}); }
  catch(error) { console.error("[market-search] could not refund failed search",{status:error.status||0}); }
}
function setupError(error) {
  if(error&&error.status===404)return true;
  const message=String(error&&error.data&&error.data.message||"");
  return /reserve_material_search|material_search_usage|schema cache/i.test(message);
}

export async function onRequestGet({request,env}) {
  if(!isSameOrigin(request))return json({error:"Origen de solicitud no permitido."},403);
  const session=await readSession(request,env);
  if(!session)return json({code:"LOGIN_REQUIRED",error:"Inicia sesión o crea una cuenta para usar tus 20 búsquedas gratis."},401);
  const url=new URL(request.url),query=String(url.searchParams.get("q")||"").trim().replace(/\s+/g," "),country=String(url.searchParams.get("country")||"").trim().toLowerCase(),city=String(url.searchParams.get("city")||"").trim().replace(/[\r\n]/g," ").slice(0,80);
  if(query.length<2||query.length>120)return json({error:"Escribe un material de entre 2 y 120 caracteres."},400);
  if(!supportedCountryCodes.has(country))return json({code:"UNSUPPORTED_COUNTRY",error:"Selecciona un país disponible para Google Shopping en SerpApi."},400);
  let config,quota;
  try { config=getSupabaseConfig(env); quota=await reserve(config,session.id); }
  catch(error) {
    if(setupError(error))return json({code:"SEARCH_LIMIT_SETUP_REQUIRED",error:"Falta instalar la migración de cuota de búsqueda en Supabase. Aplica supabase/material-search-quota.sql y vuelve a intentar."},503);
    console.error("[market-search] could not reserve user quota",{status:error.status||0});
    return json({code:"SEARCH_LIMIT_UNAVAILABLE",error:"No se pudo validar tu cuota en Supabase. Inténtalo más tarde."},503);
  }
  if(!quota.allowed)return json({code:"SEARCH_LIMIT",error:"Ya utilizaste tus 20 búsquedas gratis para esta cuenta.",searchesUsed:Number(quota.searches_used),searchesRemaining:0,searchLimit:LIMIT},429);
  const usage={searchesUsed:Number(quota.searches_used),searchesRemaining:Math.max(0,LIMIT-Number(quota.searches_used)),searchLimit:LIMIT};
  const apiKey=String(env.SERPAPI_API_KEY||"").trim();
  if(!apiKey){await refund(config,session.id);return json({code:"CONFIG_MISSING",error:"El buscador requiere configurar SERPAPI_API_KEY en Cloudflare."},503);}
  const currency=currencies[country]||"USD",upstreamUrl=new URL("https://serpapi.com/search.json");
  upstreamUrl.search=new URLSearchParams({engine:"google",tbm:"shop",q:qForSearch(query),google_domain:"google.com",gl:country,hl:"es",api_key:apiKey}).toString();
  if(city)upstreamUrl.searchParams.set("location",city);
  try {
    const upstream=await fetch(upstreamUrl,{headers:{Accept:"application/json"},signal:AbortSignal.timeout(15000)});let data;
    try { data=await upstream.json(); } catch { await refund(config,session.id);return json(providerFailure(upstream.status>=400?upstream.status:502),502); }
    if(!upstream.ok){const detail=safeProviderDetail(data.error,apiKey);console.error("[market-search] SerpApi request failed",{status:upstream.status,detail});await refund(config,session.id);return json(providerFailure(upstream.status,detail),502);}
    if(data.search_metadata?.status==="Error"){const detail=safeProviderDetail(data.error,apiKey);await refund(config,session.id);return json({code:"PROVIDER_SEARCH",error:detail?`SerpApi no pudo completar la búsqueda: ${detail}`:providerFailure(502).error},502);}
    const ranked=(Array.isArray(data.shopping_results)?data.shopping_results:[]).map(item=>({title:String(item.title||"Producto sin nombre").slice(0,220),store:String(item.source||"Tienda no identificada").slice(0,100),price:Number(item.extracted_price),currency,link:safeProductLink(item.product_link||item.link),delivery:String(item.delivery||"").slice(0,160),matchScore:similarity(query,item.title)})).filter(item=>Number.isFinite(item.price)&&item.price>0&&item.matchScore>=20).sort((a,b)=>b.matchScore-a.matchScore||a.price-b.price).slice(0,30);
    const selected=ranked.filter(item=>item.matchScore>=Math.max(20,(ranked[0]?.matchScore||0)-28)).slice(0,8);
    const estimateOffers=selected.length?selected:ranked.slice(0,5),prices=estimateOffers.map(item=>item.price),estimateConfidence=estimateOffers.length>=5&&estimateOffers[0]?.matchScore>=65?"alta":estimateOffers.length>=3&&estimateOffers[0]?.matchScore>=40?"media":"baja";
    return json({query,location:[city,country.toUpperCase()].filter(Boolean).join(", "),country,currency,median:prices.length?median(prices):null,low:prices.length?Math.min(...prices):null,high:prices.length?Math.max(...prices):null,offerCount:ranked.length,estimateOfferCount:estimateOffers.length,estimateConfidence,offers:ranked,...usage,checkedAt:new Date().toISOString(),provider:"Google Shopping · SerpApi"});
  } catch(error) {
    await refund(config,session.id);
    const timedOut=error&&(error.name==="TimeoutError"||error.name==="AbortError");
    return json({code:timedOut?"PROVIDER_TIMEOUT":"PROVIDER_UNAVAILABLE",error:timedOut?"La búsqueda tardó demasiado. Vuelve a intentarlo.":"No se pudo conectar con el proveedor de búsqueda."},502);
  }
}
function qForSearch(query){return query+" construcción";}
export async function onRequest({request,env}) { if(request.method==="GET")return onRequestGet({request,env});return json({error:"Método no permitido."},405); }
