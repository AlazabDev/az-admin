const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const fixed=["n8n","elevenlabs","mcp-gateway","wai-mcp","infisical"];
const relationFields=["application_id","system_id","environment_id","project_id","owner_id"];
const validTarget=v=>typeof v==="string"&&(fixed.includes(v)||["integration:","webhook:"].some(prefix=>v.startsWith(prefix)&&uuid.test(v.slice(prefix.length))));
const specs={
  integrations:["integrations","id,project_id,type,is_active,created_at","id.asc"],
  webhooks:["webhook_endpoints","id,project_id,is_active,created_at","id.asc"],
  events:["webhook_events","id,source,created_at","created_at.desc,id.desc"],
  logs:["webhook_logs","id,response_status,processing_time_ms,received_at,processed_at","received_at.desc,id.desc"],
  settings:["az_admin_integration_settings","target_id,application_id,system_id,environment_id,project_id,owner_id,updated_at","target_id.asc"],
  application_id:["sso_apps","id,name_ar,name_en","id.asc"],
  system_id:["systems","id,name","id.asc"],
  environment_id:["environments","id,name","id.asc"],
  project_id:["projects","id,name","id.asc"],
};
export async function integrationCenter({body,identity,request,headers,base,json}){
  if(body.action==="list"){
    const data={},relations={};let hasMore=false;
    const results=await Promise.all(Object.entries(specs).map(async ([key,[table,select,order]])=>{
      const result=await request(base+table+"?"+new URLSearchParams({select,order,limit:"101"}),{headers});
      if(!result.ok)throw Error("unavailable");
      const rows=await result.json();
      if(!Array.isArray(rows))throw Error("unavailable");
      
      // Select response columns explicitly even if the upstream response is malformed.
      const projected=rows.slice(0,100).map(row=>Object.fromEntries(select.split(",").map(k=>[k,row[k]??null])));
      return {key,projected,more:rows.length>100};
    }));
    for(const {key,projected,more} of results){
      hasMore||=more;
      if(key.endsWith("_id"))relations[key]=projected.map(r=>({id:r.id,name:r.name??r.name_ar??r.name_en??r.id}));
      else data[key]=key==="settings"&&!identity.owner?projected.filter(r=>r.target_id!=="infisical"):projected;
    }
    return json(200,{...data,relations,hasMore});
  }
  if(body.action!=="save"||!identity.owner)return json(403,{error:"forbidden"});
  if(!validTarget(body.target)||!body.fields||typeof body.fields!=="object"||Array.isArray(body.fields)||
     Object.keys(body.fields).length!==relationFields.length||!relationFields.every(k=>Object.hasOwn(body.fields,k)&&(body.fields[k]===null||(typeof body.fields[k]==="string"&&uuid.test(body.fields[k]))))||
     !(body.expected===null||(typeof body.expected==="string"&&Number.isFinite(Date.parse(body.expected)))))return json(400,{error:"invalid"});
  const f=body.fields;
  const result=await request(base+"rpc/az_admin_integration_save",{method:"POST",headers,body:JSON.stringify({p_target:body.target,p_application:f.application_id,p_system:f.system_id,p_environment:f.environment_id,p_project:f.project_id,p_owner:f.owner_id,p_expected:body.expected})});
  if(result.ok)return json(200,{saved:true});
  const error=await result.json().catch(()=>({}));
  return json(error.code==="40001"?409:["23503","23514","22023","22P02","P0002"].includes(error.code)?400:503,{error:error.code==="40001"?"conflict":"unavailable"});
}
