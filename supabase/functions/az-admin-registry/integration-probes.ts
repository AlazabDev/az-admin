type IntegrationSection = "integrations" | "api-gateway" | "mcp" | "webhooks" | "secrets";
type CheckState = "healthy" | "reachable" | "access_required" | "not_configured" | "unavailable" | "rate_limited" | "redirected" | "invalid_response";
type IntegrationCheck = { id: string; name: string; url: string; section: IntegrationSection; state: CheckState; httpStatus: number | null; durationMs: number; checkedAt: string };
type Target = {id:string;name:string;url:string;section:IntegrationSection;kind:"readiness"|"mcp"|"elevenlabs"|"secrets";credential?:string};
export const targets: readonly Target[] = [
  {id:"n8n",name:"n8n",url:"https://n8n.alazab.com/healthz/readiness",section:"api-gateway",kind:"readiness"},
  {id:"elevenlabs",name:"ElevenLabs",url:"https://api.elevenlabs.io/v1/user",section:"api-gateway",kind:"elevenlabs",credential:"AZ_INTEGRATION_ELEVENLABS_KEY"},
  {id:"mcp-gateway",name:"ALAZAB MCP",url:"https://mcp.alazab.com/mcp",section:"mcp",kind:"mcp",credential:"AZ_INTEGRATION_MCP_TOKEN"},
  {id:"wai-mcp",name:"WAI MCP",url:"https://wai.alazab.com/mcp",section:"mcp",kind:"mcp",credential:"AZ_INTEGRATION_WAI_MCP_TOKEN"},
  {id:"infisical",name:"Infisical / AZ-Secrets",url:"https://env.alazab.com/api/status",section:"secrets",kind:"secrets"}
];
const validCredential=(v:string|undefined):v is string=>!!v&&v.length>=8&&v.length<=4096&&!/\s|[\x00-\x1f\x7f]/.test(v);
export function secretReferences(env:Record<string,string|undefined>) {
  return targets.flatMap(t=>t.credential?[{target:t.id,reference:t.credential,configured:validCredential(env[t.credential])}]:[]);
}
function statusOf(http:number):CheckState{
  if(http===401||http===403)return "access_required";
  if(http===429)return "rate_limited";
  if(http>=300&&http<400)return "redirected";
  return "unavailable";
}
async function readBounded(res:Response):Promise<string>{
  if(Number(res.headers.get("content-length")||0)>65536){await res.body?.cancel();throw Error("size");}
  if(!res.body)return "";
  const reader=res.body.getReader(),decoder=new TextDecoder();
  let output="",size=0;
  try{
    while(true){
      const {done,value}=await reader.read();if(done)break;
      size+=value.byteLength;if(size>65536){await reader.cancel();throw Error("size");}
      output+=decoder.decode(value,{stream:true});
      // MCP SSE streams need not close after returning the initialize result.
      if(res.headers.get("content-type")?.includes("text/event-stream")&&/\r?\n\r?\n/.test(output)){
        const events=output.split(/\r?\n\r?\n/).slice(0,-1);
        for(const event of events){
          const data=event.split(/\r?\n/).filter(l=>l.startsWith("data:")).map(l=>l.slice(5).trim()).join("\n");
          try{const json=JSON.parse(data);if(json.id===1){await reader.cancel();return JSON.stringify(json);}}catch{/* ignore non-result event */}
        }
      }
    }
    return output+decoder.decode();
  }finally{reader.releaseLock();}
}
export async function probe(target:Target,env:Record<string,string|undefined>,transport:typeof fetch=fetch):Promise<IntegrationCheck>{
  const started=Date.now();let httpStatus:number|null=null;
  const finish=(state:CheckState):IntegrationCheck=>({id:target.id,name:target.name,url:target.url,section:target.section,state,httpStatus,durationMs:Math.max(0,Date.now()-started),checkedAt:new Date().toISOString()});
  const headers:Record<string,string>={Accept:"application/json"};
  const credential=target.credential?env[target.credential]:undefined;
  if(credential!==undefined&&credential!==""&&!validCredential(credential))return finish("not_configured");
  if(target.kind==="elevenlabs"){
    if(!validCredential(credential))return finish("not_configured");
    headers["xi-api-key"]=credential;
  }
  if(target.kind==="mcp"){
    headers.Accept="application/json, text/event-stream";headers["Content-Type"]="application/json";
    if(validCredential(credential))headers.Authorization="Bearer "+credential;
  }
  try{
    const response=await transport(target.url,{method:target.kind==="mcp"?"POST":"GET",headers,redirect:"manual",cache:"no-store",signal:AbortSignal.timeout(8000),...(target.kind==="mcp"?{body:JSON.stringify({jsonrpc:"2.0",id:1,method:"initialize",params:{protocolVersion:"2025-03-26",capabilities:{},clientInfo:{name:"az-admin-health",version:"1.0.0"}}})}:{})});
    httpStatus=response.status;
    if(!response.ok){await response.body?.cancel();return finish(statusOf(response.status));}
    // Account payload is discarded in memory; no account details or credentials exposed.
    let data;try{data=JSON.parse(await readBounded(response));}catch{return finish("invalid_response");}
    if(!data||typeof data!=="object"||Array.isArray(data))return finish("invalid_response");
    if(target.kind==="readiness")return finish(data.status==="ok"?"healthy":"invalid_response");
    if(target.kind==="elevenlabs")return finish(typeof data.user_id==="string"&&typeof data.workspace_id==="string"&&typeof data.subscription==="object"&&data.subscription!==null?"healthy":"invalid_response");
    if(target.kind==="mcp")return finish(data.jsonrpc==="2.0"&&data.id===1&&typeof data.result?.protocolVersion==="string"&&typeof data.result?.serverInfo?.name==="string"&&typeof data.result?.capabilities==="object"?"healthy":"invalid_response");
    // A JSON status route proves reachability only, never secret-store access.
    return finish("reachable");
  }catch{return finish("unavailable");}
}
export async function checkIntegrations(section:IntegrationSection,env:Record<string,string|undefined>,transport:typeof fetch=fetch){
  return Promise.all(targets.filter(t=>section==="integrations"?t.section!=="secrets":t.section===section).map(t=>probe(t,env,transport)));
}
