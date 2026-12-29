import { getAIInventory } from "@/server/ai/service";
import { getAdminSession,isSameOrigin } from "@/server/auth/session";
import { registryRequest } from "@/server/registry/client";
export const dynamic="force-dynamic";
const reply=(status:number,data:unknown)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
export async function GET(){
  const r=await getAIInventory();return reply(r.status,r.data);
}
export async function POST(request:Request){
  if(!isSameOrigin(request))return reply(403,{error:"forbidden"});
  const session=await getAdminSession();
  if(session.status!=="valid")return reply(session.status==="unavailable"?503:session.status==="forbidden"?403:401,{error:session.status});
  if(!session.identity.owner)return reply(403,{error:"forbidden"});
  if(Number(request.headers.get("content-length")||0)>4096)return reply(413,{error:"invalid"});
  try{
    const raw=await request.text();if(raw.length>4096)return reply(413,{error:"invalid"});
    const b=JSON.parse(raw);
    const r=await registryRequest({resource:"ai-center",action:"save",source:b.source,agentId:b.agentId,fields:b.fields,expected:b.expected});
    return reply(r.status,r.data);
  }catch{return reply(400,{error:"invalid"});}
}
