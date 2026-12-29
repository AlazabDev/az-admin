// Fixed, read-only provider inventory. No inference, agent calls, or external mutations.
export const slots=[
  ["eleven-primary","Primary","AZ_AI_ELEVEN_PRIMARY_KEY"],
  ["eleven-art","Art","AZ_AI_ELEVEN_ART_KEY"],
  ["eleven-uberfix","uberfix-bot","AZ_AI_ELEVEN_UBERFIX_KEY"],
];
export const safeId=v=>typeof v==="string"&&/^[a-zA-Z0-9_.:@/+-]{1,200}$/.test(v);
export const safeText=v=>typeof v==="string"&&v.length>0&&v.length<=200&&!/[\x00-\x1f\x7f]/.test(v)?v:null;
const safeKey=v=>typeof v==="string"&&v.length>=8&&v.length<=4096&&!/\s|[\x00-\x1f\x7f]/.test(v);
const now=()=>new Date().toISOString();
const stateFor=s=>s===401||s===403?"access_required":s===429?"rate_limited":s>=300&&s<400?"redirected":"unavailable";
export async function jsonResponse(res,max=2097152){
  if(Number(res.headers.get("content-length")||0)>max){await res.body?.cancel();throw Error("oversized");}
  if(!res.body)throw Error("missing");
  const reader=res.body.getReader(),decoder=new TextDecoder();let size=0,out="";
  try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>max){await reader.cancel();throw Error("oversized");}out+=decoder.decode(value,{stream:true});}return JSON.parse(out+decoder.decode());}finally{reader.releaseLock();}
}
function finish(id,label,state,httpStatus,items,more=false){
  return {source:{id,label,state,httpStatus,checkedAt:now(),count:items.length,hasMore:more},items};
}
export async function readEleven(slot,env,transport=fetch){
  const [id,label,ref]=slot,key=env[ref];let status=null;
  if(!safeKey(key))return finish(id,label,"not_configured",null,[]);
  try{
    const res=await transport("https://api.elevenlabs.io/v1/convai/agents?page_size=100",{method:"GET",headers:{"xi-api-key":key,Accept:"application/json"},redirect:"manual",cache:"no-store",signal:AbortSignal.timeout(7000)});
    status=res.status;if(!res.ok){await res.body?.cancel();return finish(id,label,stateFor(status),status,[]);}
    let body;try{body=await jsonResponse(res);}catch{return finish(id,label,"invalid_response",status,[]);}
    if(!Array.isArray(body?.agents)||typeof body.has_more!=="boolean")return finish(id,label,"invalid_response",status,[]);
    const seen=new Set(),items=[];
    for(const a of body.agents.slice(0,100)){
      if(!safeId(a?.agent_id)||!safeText(a.name)||typeof a.archived!=="boolean"||seen.has(a.agent_id))continue;
      seen.add(a.agent_id);items.push({source:id,id:a.agent_id,name:a.name,provider:"elevenlabs",providerAgentId:a.agent_id,deployment:null,active:!a.archived,version:null,voiceId:safeId(a.voice_id)?a.voice_id:null});
    }
    const partial=body.has_more||items.length!==body.agents.length;
    return finish(id,label,partial?"partial":"available",status,items,body.has_more||body.agents.length>100);
  }catch{return finish(id,label,"unavailable",status,[]);}
}
export async function readOllama(env,transport=fetch){
  const id="ollama",label="Ollama",key=env.AZ_AI_OLLAMA_BASIC_AUTH;let status=null;
  const headers={Accept:"application/json"};
  const bearer=env.AZ_AI_OLLAMA_BEARER_TOKEN;
  if(bearer&&key)return finish(id,label,"not_configured",null,[]);
  if(bearer){if(!safeKey(bearer))return finish(id,label,"not_configured",null,[]);headers.Authorization="Bearer "+bearer;}
  if(key){if(!safeKey(key)||!(/^[A-Za-z0-9+/]+={0,2}$/.test(key)))return finish(id,label,"not_configured",null,[]);headers.Authorization="Basic "+key;}
  try{
    const res=await transport("https://ollama.alazab.com/api/tags",{method:"GET",headers,redirect:"manual",cache:"no-store",signal:AbortSignal.timeout(7000)});
    status=res.status;if(!res.ok){await res.body?.cancel();return finish(id,label,stateFor(status),status,[]);}
    let body;try{body=await jsonResponse(res);}catch{return finish(id,label,"invalid_response",status,[]);}
    if(!Array.isArray(body?.models))return finish(id,label,"invalid_response",status,[]);
    const seen=new Set(),items=[];
    for(const m of body.models.slice(0,100)){
      if(!safeId(m?.name)||seen.has(m.name))continue;seen.add(m.name);
      items.push({source:id,id:m.name,name:m.name,provider:"ollama",evidence:"installed",sizeBytes:Number.isSafeInteger(m.size)&&m.size>=0?m.size:null,role:null});
    }
    return finish(id,label,items.length!==body.models.length?"partial":"available",status,items,body.models.length>100);
  }catch{return finish(id,label,"unavailable",status,[]);}
}
export function createProviderInventory(env,transport){
  let cached=null;
  return ()=>{
    if(cached&&cached.until>Date.now())return cached.promise;
    const promise=Promise.all([...slots.map(slot=>readEleven(slot,env,transport)),readOllama(env,transport)]).then(results=>({sources:results.map(r=>r.source),agents:results.slice(0,3).flatMap(r=>r.items),models:results[3].items}));
    cached={until:Date.now()+30000,promise};return promise;
  };
}
