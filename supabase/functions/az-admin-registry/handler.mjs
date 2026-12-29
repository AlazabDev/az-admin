import { operationsCenter } from "./operations-center.mjs";
import { createMonitoringCenter } from "./monitoring-center.mjs";
import { aiCenter } from "./ai-center.mjs";
import { createProviderInventory } from "./ai-providers.mjs";
import { integrationCenter } from "./integration-center.mjs";
// Keep all table names and response/write fields fixed; no arbitrary PostgREST proxy.
const specs = {
  applications: { table: "sso_apps", read: "id,slug,name_ar,name_en,base_url,is_active,updated_at", write: [] },
  projects: { table: "projects", read: "id,name,slug,description,status,is_published,updated_at", write: ["name","slug","description","status"] },
  services: { table: "systems", read: "id,name,code,description,status,health,criticality,updated_at", write: ["name","code","description","status","criticality"] },
  servers: { table: "az_admin_servers", read: "id,name,provider,region,hostname,source_ref,system_id,environment_id,application_id,project_id,status,updated_at", write: ["name","provider","region","hostname","source_ref","system_id","environment_id","application_id","project_id","status"] },
  databases: { table: "databases", read: "id,name,code,engine,version,system_id,environment_id,status,health,updated_at", write: ["name","code","engine","version","system_id","environment_id","status"] },
  environments: { table: "environments", read: "id,name,code,kind,region,system_id,status,health,updated_at", write: ["name","code","kind","region","system_id","status"] },
  "data-sources": { table: "data_sources", read: "id,name,code,kind,region,system_id,status,health,updated_at", write: ["name","code","kind","region","system_id","status"] }
};
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const lifecycle = ["active","inactive","maintenance","deprecated","archived","unknown"];
const choices = { criticality:["critical","high","medium","low","unknown"], environments:["production","staging","development","testing","sandbox","dr","other"], "data-sources":["api","file_store","object_storage","queue","cache","warehouse","vector_store","spreadsheet","other"] };
const object = value => value && typeof value === "object" && !Array.isArray(value);
const json = (status, body) => Response.json(body,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
export function verifyIdentity(body, now = Math.floor(Date.now()/1000)) {
  const c = body?.data?.claims;
  if (body?.ok !== true || body?.data?.valid !== true || !c || c.iss !== "https://auth.alazab.com" ||
      c.aud !== "az-admin" || c.app !== "az-admin" || typeof c.sub !== "string" || !uuid.test(c.sub) ||
      typeof c.jti !== "string" || !uuid.test(c.jti) || !Array.isArray(c.roles) || !c.roles.every(r=>typeof r==="string") ||
      ![c.exp,c.iat,c.nbf].every(Number.isSafeInteger) || c.exp <= now || c.iat > now+60 || c.nbf > now+60 ||
      c.nbf < c.iat || c.exp <= c.nbf || c.exp-c.iat > 900) return null;
  const owner = c.roles.includes("platform_owner");
  return owner || c.roles.includes("platform_admin") ? {owner} : null;
}
export function validateFields(resource, fields, creating) {
  const spec = Object.hasOwn(specs,resource) ? specs[resource] : null;
  if (!spec || !object(fields) || !Object.keys(fields).length) return null;
  const out = {};
  for (const [key, value] of Object.entries(fields)) {
    if (!spec.write.includes(key)) return null;
    if (key.endsWith("_id")) {
      if (value !== null && (typeof value !== "string" || !uuid.test(value))) return null;
      out[key] = value;
      continue;
    }
    if (typeof value !== "string") return null;
    const clean = value.trim();
    if (clean.length > (key==="description" ? 2000 : key==="source_ref" ? 500 : 160)) return null;
    if (["name","provider","source_ref","engine","slug","status","kind","criticality"].includes(key) && !clean) return null;
    if (key==="status" && resource!=="projects" && !lifecycle.includes(clean)) return null;
    if (key==="criticality" && !choices.criticality.includes(clean)) return null;
    if (key==="kind" && !choices[resource]?.includes(clean)) return null;
    if (key==="slug" && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(clean)) return null;
    if (key==="hostname" && clean && !/^[a-zA-Z0-9.:-]+$/.test(clean)) return null;
    out[key] = clean;
  }
  if (creating && (!out.name || (resource==="servers" && (!out.provider || !out.source_ref)) || (resource==="projects" && !out.slug))) return null;
  return out;
}
// Dedicated machine credential grants only the fixed monitoring write (never registry reads).
export async function validSchedulerKey(supplied,expected){
 if(typeof supplied!=="string"||typeof expected!=="string"||!/^[a-f0-9]{64}$/.test(expected)||!/^[a-f0-9]{64}$/.test(supplied))return false;
 const encoder=new TextEncoder();
 const [a,b]=await Promise.all([crypto.subtle.digest("SHA-256",encoder.encode(supplied)),crypto.subtle.digest("SHA-256",encoder.encode(expected))]);
 const x=new Uint8Array(a),y=new Uint8Array(b);let diff=0;
 for(let i=0;i<x.length;i++)diff|=x[i]^y[i];
 return diff===0;
}
export function createHandler({ projectUrl, publishableKey, serviceKey, transport = fetch, integrationEnv = {}, aiEnv = {}, schedulerKey }) {
  const providerInventory=createProviderInventory(aiEnv,transport);
  const monitoringCenter=createMonitoringCenter();
  const request = (url,options) => transport(url,{ ...options,redirect:"error",signal:AbortSignal.timeout(8000) });
  return async function handler(req) {
    if (req.method!=="POST") return json(405,{error:"method"});
    if(req.headers.has("x-az-monitor-key")){
      if(!await validSchedulerKey(req.headers.get("x-az-monitor-key"),schedulerKey))return json(403,{error:"forbidden"});
      if(!projectUrl||!serviceKey)return json(503,{error:"unavailable"});
      try{
        if(Number(req.headers.get("content-length")||0)>256)return json(413,{error:"invalid"});
        const raw=await req.text();if(raw.length>256)return json(413,{error:"invalid"});
        const body=JSON.parse(raw);
        if(!object(body)||body.resource!=="monitoring-center"||body.action!=="scheduled-check"||Object.keys(body).length!==2)return json(403,{error:"forbidden"});
        return await monitoringCenter({body,identity:{owner:false,machine:true},request,headers:{apikey:serviceKey,Authorization:"Bearer "+serviceKey,"Content-Type":"application/json"},base:projectUrl+"/rest/v1/",json,env:integrationEnv,transport});
      }catch{return json(400,{error:"invalid"});}
    }
    const token = req.headers.get("authorization")?.match(/^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/)?.[1];
    if (!token || token.length>3500) return json(401,{error:"unauthorized"});
    if (!projectUrl || !publishableKey || !serviceKey) return json(503,{error:"unavailable"});
    try {
      // The central verifier checks current app status, revocation, audience and role equality.
      const checked=await request(projectUrl+"/functions/v1/portal-jwt/verify",{method:"POST",headers:{apikey:publishableKey,"Content-Type":"application/json"},body:JSON.stringify({token,audience:"az-admin"})});
      if(!checked.ok) return json(503,{error:"unavailable"});
      const identity=verifyIdentity(await checked.json());
      if(!identity) return json(403,{error:"forbidden"});
      if(Number(req.headers.get("content-length")||0)>16000) return json(413,{error:"invalid"});
      const raw=await req.text(); if(raw.length>16000) return json(413,{error:"invalid"});
      let body; try {body=JSON.parse(raw)} catch{return json(400,{error:"invalid"})}
      if(object(body)&&body.resource==="operations-center")return await operationsCenter({body,identity,request,headers:{apikey:serviceKey,Authorization:"Bearer "+serviceKey,"Content-Type":"application/json"},base:projectUrl+"/rest/v1/",json});
      if(object(body)&&body.resource==="monitoring-center")return await monitoringCenter({body,identity,request,headers:{apikey:serviceKey,Authorization:"Bearer "+serviceKey,"Content-Type":"application/json"},base:projectUrl+"/rest/v1/",json,env:integrationEnv,transport});
      if(object(body)&&body.resource==="ai-center")return await aiCenter({body,identity,request,headers:{apikey:serviceKey,Authorization:"Bearer "+serviceKey,"Content-Type":"application/json"},base:projectUrl+"/rest/v1/",json,providerInventory});
      if(object(body)&&body.resource==="integration-center")return await integrationCenter({body,identity,request,headers:{apikey:serviceKey,Authorization:"Bearer "+serviceKey,"Content-Type":"application/json"},base:projectUrl+"/rest/v1/",json,env:integrationEnv,transport});
      if(!object(body)||typeof body.resource!=="string"||!Object.hasOwn(specs,body.resource)) return json(400,{error:"invalid"});
      const {resource,action}=body; const spec=specs[resource];
      const headers={apikey:serviceKey,Authorization:"Bearer "+serviceKey,"Content-Type":"application/json"};
      const base=projectUrl+"/rest/v1/";
      if(action==="list"){
        const offset=body.offset??0;
        if(!Number.isSafeInteger(offset)||offset<0||offset>1000000) return json(400,{error:"invalid"});
        const params=new URLSearchParams({select:spec.read,order:"id.asc",limit:"101",offset:String(offset)});
        const result=await request(base+spec.table+"?"+params,{headers});
        if(!result.ok) return json(503,{error:"unavailable"});
        const rows=await result.json();
        if(!Array.isArray(rows))return json(503,{error:"unavailable"});
        return json(200,{rows:rows.slice(0,100),hasMore:rows.length>100,source:"public."+spec.table,canWrite:spec.write.length>0&&(resource!=="projects"||identity.owner)});
      }
      if(action!=="save"||!spec.write.length||(resource==="projects"&&!identity.owner))return json(403,{error:"forbidden"});
      const id=body.id??null;
      if(id!==null&&(typeof id!=="string"||!uuid.test(id)||typeof body.expectedUpdatedAt!=="string"||!Number.isFinite(Date.parse(body.expectedUpdatedAt))))return json(400,{error:"invalid"});
      const fields=validateFields(resource,body.fields,id===null);
      if(!fields)return json(400,{error:"invalid"});
      const result=await request(base+"rpc/az_admin_registry_write",{method:"POST",headers,body:JSON.stringify({p_resource:resource,p_id:id,p_fields:fields,p_expected_updated_at:id===null?null:body.expectedUpdatedAt})});
      if(!result.ok){
        const error=await result.json().catch(()=>({}));
        if(["23505","40001"].includes(error.code))return json(409,{error:"conflict"});
        if(["23503","23514","23502","22023","22P02"].includes(error.code))return json(400,{error:"invalid"});
        if(error.code==="P0002")return json(404,{error:"missing"});
        return json(503,{error:"unavailable"});
      }
      return json(200,{id:await result.json()});
    } catch {return json(503,{error:"unavailable"});}
  };
}

