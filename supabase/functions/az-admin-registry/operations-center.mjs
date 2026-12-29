// Fixed, projected operational inventory; no arbitrary tables, credentials or URLs.
const countSpecs={
 applications:"sso_apps", users:"adp_profiles", servers:"az_admin_servers",
 databases:"databases", agents:"azabot_agents", integrations:"integrations",
};
const state=(source,count=null)=>({source:"public."+source,count});
export async function exactCount(request,base,headers,table,filter={}){
 try{
  const result=await request(base+table+"?"+new URLSearchParams({select:"id",...filter}),{method:"HEAD",headers:{...headers,Prefer:"count=exact",Range:"0-0"}});
  const match=result.headers.get("content-range")?.match(/^(?:\d+-\d+|\*)\/(\d+)$/);
  const count=match?Number(match[1]):NaN;
  return state(table,result.ok&&Number.isSafeInteger(count)&&count>=0?count:null);
 }catch{return state(table);}
}
const text=(v)=>typeof v==="string"&&v.length<=300?v:null;
const safeUrl=(v,hostOnly=false)=>{
 try{const u=new URL(v);if(!["https:","http:"].includes(u.protocol)||u.username||u.password)return null;return hostOnly?u.hostname:u.origin+u.pathname;}catch{return null;}
};
export async function operationsCenter({body,identity,request,headers,base,json}){
 if(body.action!=="list"||Object.keys(body).some(k=>!["resource","action","section"].includes(k))||!["overview","organizations","domains","storage","settings"].includes(body.section))return json(400,{error:"invalid"});
 const read=async(table,select,filter={})=>{
  try{
   const r=await request(base+table+"?"+new URLSearchParams({select,order:"id.asc",limit:"101",...filter}),{headers});
   if(!r.ok){await r.body?.cancel();return {available:false,rows:[],hasMore:false,source:"public."+table};}
   const raw=await r.json();if(!Array.isArray(raw))throw Error("invalid");
   return {available:true,rows:raw.slice(0,100).map(row=>Object.fromEntries(select.split(",").map(k=>[k,row[k]??null]))),hasMore:raw.length>100,source:"public."+table};
  }catch{return {available:false,rows:[],hasMore:false,source:"public."+table};}
 };
 const count=(table,filter)=>exactCount(request,base,headers,table,filter);
 const checkedAt=new Date().toISOString();
 if(body.section==="overview"){
  const pairs=await Promise.all(Object.entries(countSpecs).map(async ([key,table])=>[key,await count(table)]));
  const incidents=await count("az_admin_monitor_incidents",{closed_at:"is.null"});
  return json(200,{checkedAt,metrics:Object.fromEntries(pairs),incidents});
 }
 if(body.section==="organizations"){
  // Branch references are real but are not a verified legal-entity register.
  const branches=await read("branches","id,name,company_id");
  return json(200,{checkedAt,...branches,rows:branches.rows.map(r=>({id:text(r.id),name:text(r.name),company_id:text(r.company_id)}))});
 }
 if(body.section==="domains"){
  const apps=await read("sso_apps","id,slug,name_ar,name_en,base_url,is_active");
  return json(200,{checkedAt,...apps,rows:apps.rows.map(r=>({id:text(r.id),slug:text(r.slug),name_ar:text(r.name_ar),name_en:text(r.name_en),hostname:safeUrl(r.base_url,true),is_active:typeof r.is_active==="boolean"?r.is_active:null}))});
 }
 if(body.section==="storage"){
  const [endpoints,objects]=await Promise.all([read("storage_endpoints","id,label,provider,region,is_active,updated_at"),count("storage_objects")]);
  return json(200,{checkedAt,...endpoints,objects});
 }
 const app=await read("sso_apps","id,slug,base_url,redirect_url,is_active",{slug:"eq.az-admin"});
 return json(200,{checkedAt,...app,rows:app.rows.map(r=>({id:text(r.id),slug:text(r.slug),base_url:safeUrl(r.base_url),redirect_url:safeUrl(r.redirect_url),is_active:typeof r.is_active==="boolean"?r.is_active:null})),owner:identity.owner});
}
