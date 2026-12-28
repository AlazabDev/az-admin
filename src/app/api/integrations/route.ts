import { getIntegrationCenter } from "@/server/integrations/service";
import { isIntegrationSection } from "@/features/integrations/contract";
import { getAdminSession,isSameOrigin } from "@/server/auth/session";
import { registryRequest } from "@/server/registry/client";

export const dynamic="force-dynamic";
const reply=(status:number,data:unknown)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
export async function GET(request:Request){
  const section=new URL(request.url).searchParams.get("section")??"integrations";
  if(!isIntegrationSection(section))return reply(400,{error:"invalid"});
  const result=await getIntegrationCenter(section);
  return reply(result.status,result.data);
}
export async function POST(request:Request){
  if(!isSameOrigin(request))return reply(403,{error:"forbidden"});
  const session=await getAdminSession();
  if(session.status!=="valid")return reply(session.status==="unavailable"?503:session.status==="forbidden"?403:401,{error:session.status});
  if(!session.identity.owner)return reply(403,{error:"forbidden"});
  if(Number(request.headers.get("content-length")||0)>4096)return reply(413,{error:"invalid"});
  try{
    const raw=await request.text();if(raw.length>4096)return reply(413,{error:"invalid"});
    const body=JSON.parse(raw);
    const result=await registryRequest({resource:"integration-center",action:"save",target:body.target,fields:body.fields,expected:body.expected});
    return reply(result.status,result.data);
  }catch{return reply(400,{error:"invalid"});}
}
