import {safeId,safeText,jsonResponse} from "./ai-providers.mjs";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const linkFields=["application_id","system_id","environment_id","project_id","model_source","model_id"];
const agentFields=["default_agent","vision_agent","core_agent","maint_agent","auth_agent","finance_agent","production_agent","payments_agent","project_agent","copilot_agent"];
const cfgFields=["default_deployment","deployment","core_model","maint_model","finance_model","gpt_model","embedding_model","speech_to_text_model","voice_live_model","a2a_model"];
const relationSpecs={application_id:["sso_apps","id,name_ar,name_en"],system_id:["systems","id,name"],environment_id:["environments","id,name"],project_id:["projects","id,name"]};
const time=()=>new Date().toISOString();
async function rows(request,headers,base,table,select,order="id.asc"){
  try{const response=await request(base+table+"?"+new URLSearchParams({select,order,limit:"101"}),{headers});
    if(!response.ok){await response.body?.cancel();return null;}
    const data=await jsonResponse(response);return Array.isArray(data)?data:null;
  }catch{return null;}
}
function source(id,label,data,count){return {id,label,state:data===null?"unavailable":data.length>100?"partial":"configured",httpStatus:null,checkedAt:time(),count,hasMore:data!==null&&data.length>100};}
async function inventory({request,headers,base,providerInventory}){
  const [external,central,config,links,...relations]=await Promise.all([
    providerInventory(),
    rows(request,headers,base,"azabot_agents","id,name,provider,agent_name,agent_version,deployment,is_active,updated_at"),
    rows(request,headers,base,"ai_settings","id,provider,environment,enabled,connection_status,last_connection_check,updated_at,"+[...cfgFields,...agentFields].join(",")),
    rows(request,headers,base,"az_admin_ai_agent_links","source,agent_id,application_id,system_id,environment_id,project_id,model_source,model_id,updated_at","source.asc,agent_id.asc"),
    ...Object.values(relationSpecs).map(([table,select])=>rows(request,headers,base,table,select))
  ]);
  const agents=(central??[]).slice(0,100).filter(a=>typeof a?.id==="string"&&uuid.test(a.id)&&safeText(a.name)).map(a=>({source:"azabot",id:a.id,name:a.name,provider:safeText(a.provider)??"unknown",providerAgentId:safeId(a.agent_name)?a.agent_name:null,deployment:safeId(a.deployment)?a.deployment:null,active:typeof a.is_active==="boolean"?a.is_active:null,version:safeText(a.agent_version),voiceId:null}));
  const models=new Map();
  const add=(provider,id,role)=>{
    if(!safeId(id)||!safeId(provider))return;
    const key=provider+":"+id;
    const current=models.get(key);
    if(current){if(!current.role.split(", ").includes(role))current.role+=", "+role;return;}
    models.set(key,{source:"central:"+provider,id,name:id,provider,evidence:"configured",sizeBytes:null,role});
  };
  for(const a of agents)add(a.provider,a.deployment,"agent deployment");
  for(const cfg of (config??[]).slice(0,100))for(const field of cfgFields)add(safeId(cfg.provider)?cfg.provider:"unknown",cfg[field],field);
  const references=new Map();
  for(const cfg of (config??[]).slice(0,100))for(const field of agentFields){
    const id=cfg[field];if(!safeId(id))continue;
    const provider=safeId(cfg.provider)?cfg.provider:"unknown";
    const key=JSON.stringify([provider,id]);
    const existing=references.get(key);
    if(existing){if(!existing.roles.includes(field))existing.roles.push(field);continue;}
    references.set(key,{id,provider,roles:[field],registered:agents.some(a=>a.providerAgentId===id)});
  }
  const settings=(config??[]).slice(0,100).map(c=>({id:c.id,provider:safeText(c.provider),environment:safeText(c.environment),enabled:typeof c.enabled==="boolean"?c.enabled:null,connectionStatus:safeText(c.connection_status),lastCheck:safeText(c.last_connection_check),updatedAt:safeText(c.updated_at)}));
  const rel=Object.fromEntries(Object.keys(relationSpecs).map((k,i)=>[k,(relations[i]??[]).slice(0,100).filter(r=>typeof r.id==="string"&&uuid.test(r.id)).map(r=>({id:r.id,name:safeText(r.name??r.name_ar??r.name_en)??r.id}))]));
  return {agents:[...agents,...external.agents],models:[...models.values(),...external.models],sources:[source("azabot","AZABOT registry",central,agents.length),source("ai-settings","AI settings (configured)",config,settings.length),...external.sources],settings,agentReferences:[...references.values()],links:(links??[]).slice(0,100).map(r=>Object.fromEntries(["source","agent_id",...linkFields,"updated_at"].map(k=>[k,r[k]??null]))),relations:rel,linksAvailable:links!==null&&relations.every(r=>r!==null),hasMoreRelations:links?.length>100||relations.some(r=>r&&r.length>100)};
}
export async function aiCenter(ctx){
  const {body,identity,request,headers,base,json}=ctx;
  if(body.action==="list"){const result=await inventory(ctx);return json(200,{...result,canManage:identity.owner});}
  if(body.action!=="save"||!identity.owner)return json(403,{error:"forbidden"});
  const f=body.fields;
  if(!safeId(body.source)||!safeId(body.agentId)||!f||typeof f!=="object"||Array.isArray(f)||Object.keys(f).length!==linkFields.length||!linkFields.every(k=>Object.hasOwn(f,k))||
    !linkFields.slice(0,4).every(k=>f[k]===null||(typeof f[k]==="string"&&uuid.test(f[k])))||
    !((f.model_source===null&&f.model_id===null)||(safeId(f.model_source)&&safeId(f.model_id)))||
    !(body.expected===null||(typeof body.expected==="string"&&Number.isFinite(Date.parse(body.expected)))))return json(400,{error:"invalid"});
  const data=await inventory(ctx);
  if(!data.linksAvailable)return json(503,{error:"unavailable"});
  if(!data.agents.some(a=>a.source===body.source&&a.id===body.agentId))return json(404,{error:"missing"});
  if(f.model_id!==null&&!data.models.some(m=>m.source===f.model_source&&m.id===f.model_id))return json(400,{error:"invalid"});
  const response=await request(base+"rpc/az_admin_ai_link_save",{method:"POST",headers,body:JSON.stringify({p_source:body.source,p_agent_id:body.agentId,p_application:f.application_id,p_system:f.system_id,p_environment:f.environment_id,p_project:f.project_id,p_model_source:f.model_source,p_model_id:f.model_id,p_expected:body.expected})});
  if(response.ok)return json(200,{saved:true});
  const error=await response.json().catch(()=>({}));
  return json(error.code==="40001"?409:["23503","23514","22023","22P02"].includes(error.code)?400:503,{error:error.code==="40001"?"conflict":"unavailable"});
}
