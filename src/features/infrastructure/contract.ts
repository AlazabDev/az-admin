// Network adapters are used on the server only. All outbound destinations are fixed.
export const serviceTargets = [
  {id:"supcloud",name:"SupCloud",url:"https://supcloud.alazab.com/healthz",kind:"supcloud"},
  {id:"n8n",name:"n8n",url:"https://n8n.alazab.com/healthz/readiness",kind:"n8n"},
  {id:"nextcloud",name:"Nextcloud",url:"https://alazab.cloud/status.php",kind:"nextcloud"},
  {id:"ollama",name:"Ollama",url:"https://ollama.alazab.com/api/version",kind:"ollama"},
  {id:"mcp",name:"MCP Gateway",url:"https://mcp.alazab.com/",kind:"http"},
  {id:"cctv",name:"AZ-CCTV",url:"https://cctv.alazab.com/",kind:"http"},
] as const;
export type State = "healthy"|"reachable"|"degraded"|"access_required"|"unavailable"|"invalid_response"|"rate_limited"|"not_configured"|"partial"|"redirected";
export type ServiceCheck={id:string;name:string;url:string;state:State;httpStatus:number|null;durationMs:number;checkedAt:string;version?:string;database?:boolean};
export type ProjectObservation={id:string;name:string;region:string;status:string;observedAt:string;source:"connector_snapshot"|"management_api"};
export type ProjectInventory={state:State;projects:ProjectObservation[];checkedAt:string;liveCount:number;configuredAccounts:number};
export type FleetMetrics={state:State;checkedAt:string;values:Record<string,number>|null};
export type RegistryResource="servers"|"services"|"databases"|"environments";
export type RegistryItem={id:string;name:string;code:string|null;status:string;systemId:string|null;environmentId:string|null;provider:string|null;region:string|null;hostname:string|null};
export type RegistryInventory={resource:RegistryResource;state:"available"|"unavailable";source:string|null;hasMore:boolean;rows:RegistryItem[]};
export type HostObservation={hostname:string;observedAt:string;evidenceUrl:string;service:string};
export type InfrastructureSnapshot={hosts:HostObservation[];checkedAt:string;services:ServiceCheck[];projects:ProjectInventory;fleet:FleetMetrics;registry:RegistryInventory[]};
const MANAGEMENT_URL="https://api.supabase.com/v1/projects";
const METRICS_URL="https://supcloud.alazab.com/metrics";
const metricNames=["supcloud_accounts_total","supcloud_accounts_safe","supcloud_accounts_critical","supcloud_jobs_queued","supcloud_incidents_open"] as const;
const projectRef=/^[a-z0-9]{20}$/;
const isObject=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const safeText=(v:unknown,max=160):string|null=>typeof v==="string"&&v.trim().length>0&&v.length<=max&&!/[\u0000-\u001f\u007f]/.test(v)?v:null;
const safeVersion=(v:unknown)=>typeof v==="string"&&/^[0-9A-Za-z.+-]{1,50}$/.test(v)?v:undefined;
const statusToken=(v:unknown)=>typeof v==="string"&&/^[A-Z0-9_]{1,64}$/.test(v)?v:"UNKNOWN";
const timestamp=()=>new Date().toISOString();
function fromHttp(status:number):State {
  if(status===401||status===403)return "access_required";
  if(status===429)return "rate_limited";
  if(status>=300&&status<400)return "redirected";
  return status>=200&&status<300?"reachable":"unavailable";
}
function credential(v:unknown):v is string{return typeof v==="string"&&v.length>=8&&v.length<=4096&&!/\s|[\x00-\x1f\x7f]/.test(v);}
export function parseAccessTokens(raw:string|undefined):{tokens:string[];invalid:boolean}{
  if(!raw?.trim())return {tokens:[],invalid:false};
  try{
    const values:unknown=JSON.parse(raw);
    if(!Array.isArray(values)||values.length>10||!values.every(credential))return {tokens:[],invalid:true};
    return {tokens:[...new Set(values)],invalid:false};
  }catch{return {tokens:[],invalid:true};}
}
async function get(url:string,transport:typeof fetch,headers:Record<string,string>={}){
  return transport(url,{method:"GET",cache:"no-store",redirect:"manual",signal:AbortSignal.timeout(10000),headers});
}
async function limitedText(response:Response,max:number):Promise<string>{
  if(Number(response.headers.get("content-length")||0)>max)throw new Error("oversized");
  if(!response.body)return "";
  const reader=response.body.getReader();const decoder=new TextDecoder();
  let output="",length=0;
  try{
    while(true){
      const {done,value}=await reader.read();
      if(done)break;
      length+=value.byteLength;
      if(length>max){await reader.cancel();throw new Error("oversized");}
      output+=decoder.decode(value,{stream:true});
    }
    return output+decoder.decode();
  }finally{reader.releaseLock();}
}
async function jsonBody(response:Response,max=32768):Promise<unknown>{return JSON.parse(await limitedText(response,max));}
async function checkTarget(target:typeof serviceTargets[number],transport:typeof fetch):Promise<ServiceCheck>{
  const started=Date.now();const base={id:target.id,name:target.name,url:target.url};
  let httpStatus:number|null=null;
  const finish=(state:State,extra:{version?:string;database?:boolean}={}):ServiceCheck=>({...base,state,httpStatus,durationMs:Math.max(0,Date.now()-started),checkedAt:timestamp(),...extra});
  try{
    const res=await get(target.url,transport);httpStatus=res.status;
    const state=fromHttp(res.status);
    if(!res.ok){await res.body?.cancel();return finish(state);}
    if(target.kind==="http"){await res.body?.cancel();return finish("reachable");}
    let d:unknown;
    try{d=await jsonBody(res);}catch{return finish("invalid_response");}
    if(!isObject(d))return finish("invalid_response");
    if(target.kind==="supcloud"){
      if(d.service!=="supcloud"||typeof d.ok!=="boolean"||typeof d.database!=="boolean")return finish("invalid_response");
      return finish(d.ok&&d.database?"healthy":"degraded",{version:safeVersion(d.version),database:d.database});
    }
    if(target.kind==="n8n")return finish(d.status==="ok"?"healthy":"invalid_response");
    if(target.kind==="nextcloud"){
      if(typeof d.installed!=="boolean"||typeof d.maintenance!=="boolean"||typeof d.needsDbUpgrade!=="boolean")return finish("invalid_response");
      return finish(d.installed&&!d.maintenance&&!d.needsDbUpgrade?"healthy":"degraded",{version:safeVersion(d.versionstring)});
    }
    const version=safeVersion(d.version);
    return version?finish("healthy",{version}):finish("invalid_response");
  }catch{return finish("unavailable");}
}
export async function checkServices(transport:typeof fetch=fetch):Promise<ServiceCheck[]>{
  return Promise.all(serviceTargets.map(target=>checkTarget(target,transport)));
}
export async function readFleetMetrics(token:string|undefined,transport:typeof fetch=fetch):Promise<FleetMetrics>{
  const finish=(state:State,values:Record<string,number>|null=null):FleetMetrics=>({state,checkedAt:timestamp(),values});
  if(!token?.trim())return finish("not_configured");
  if(!credential(token))return finish("invalid_response");
  try{
    const res=await get(METRICS_URL,transport,{Authorization:"Bearer "+token});
    if(!res.ok){await res.body?.cancel();return finish(fromHttp(res.status));}
    const raw=await limitedText(res,32768);const values:Record<string,number>={};
    for(const line of raw.split(/\r?\n/)){
      const match=line.match(/^([a-z_]+)\s+(\d+)\s*$/);
      if(!match||!metricNames.some(name=>name===match[1]))continue;
      const number=Number(match[2]);
      if(Object.hasOwn(values,match[1])||!Number.isSafeInteger(number))return finish("invalid_response");
      values[match[1]]=number;
    }
    return metricNames.every(name=>Object.hasOwn(values,name))?finish("healthy",values):finish("invalid_response");
  }catch{return finish("unavailable");}
}
export async function readProjectInventory(snapshot:ProjectObservation[],rawTokens:string|undefined,transport:typeof fetch=fetch):Promise<ProjectInventory>{
  const {tokens,invalid}=parseAccessTokens(rawTokens);
  const finish=(state:State,projects:ProjectObservation[],liveCount=0):ProjectInventory=>({state,projects,liveCount,checkedAt:timestamp(),configuredAccounts:tokens.length});
  if(invalid)return finish("invalid_response",snapshot);
  if(!tokens.length)return finish("not_configured",snapshot);
  // Only project references explicitly verified for ALAZAB are returned; never expose unrelated results.
  const refs=new Set(snapshot.map(p=>p.id));const live=new Map<string,ProjectObservation>();
  const results=await Promise.all(tokens.map(async token=>{
    try{
      const res=await get(MANAGEMENT_URL,transport,{Authorization:"Bearer "+token,Accept:"application/json"});
      if(!res.ok){await res.body?.cancel();return fromHttp(res.status);}
      const data=await jsonBody(res,1048576);
      if(!Array.isArray(data))return "invalid_response" as State;
      for(const row of data){
        if(!isObject(row)||typeof row.id!=="string"||!projectRef.test(row.id)||!refs.has(row.id))continue;
        const name=safeText(row.name),region=safeText(row.region,64);
        if(!name||!region)continue;
        live.set(row.id,{id:row.id,name,region,status:statusToken(row.status),observedAt:timestamp(),source:"management_api"});
      }
      return "reachable" as State;
    }catch{return "unavailable" as State;}
  }));
  const merged=snapshot.map(p=>live.get(p.id)??p);
  if(live.size===snapshot.length&&results.every(r=>r==="reachable"))return finish("healthy",merged,live.size);
  if(results.some(r=>r==="reachable"))return finish("partial",merged,live.size);
  return finish(results.every(r=>r===results[0])?results[0]:"unavailable",merged,live.size);
}
export function projectRegistryMatch(project:ProjectObservation,registry:RegistryInventory[]):"matched"|"unmatched"|"unknown"|"ambiguous" {
  const db=registry.find(x=>x.resource==="databases");
  if(!db||db.state!=="available")return "unknown";
  const matches=db.rows.filter(r=>r.code===project.id);
  if(matches.length>1)return "ambiguous";
  if(db.hasMore)return "unknown";
  return matches.length===1?"matched":"unmatched";
}

export function hostRegistryMatch(host:HostObservation,registry:RegistryInventory[]):"matched"|"unmatched"|"unknown"|"ambiguous"{
  const servers=registry.find(x=>x.resource==="servers");
  if(!servers||servers.state!=="available")return "unknown";
  const hostname=host.hostname.toLowerCase();
  const matches=servers.rows.filter(row=>(row.hostname??row.name).toLowerCase()===hostname);
  if(matches.length>1)return "ambiguous";
  if(servers.hasMore)return "unknown";
  return matches.length===1?"matched":"unmatched";
}
