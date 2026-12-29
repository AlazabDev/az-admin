import { getAdminSession,isSameOrigin } from "@/server/auth/session";
import { registryRequest } from "@/server/registry/client";
export const dynamic="force-dynamic";
const reply=(status:number,data:unknown)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
async function run(action:"list"|"check"){
  const session=await getAdminSession();
  if(session.status!=="valid")return reply(session.status==="unavailable"?503:session.status==="forbidden"?403:401,{error:session.status});
  if(action==="check"&&!session.identity.owner)return reply(403,{error:"forbidden"});
  const r=await registryRequest({resource:"monitoring-center",action});
  return reply(r.status,r.data);
}
export async function GET(){return run("list");}
export async function POST(request:Request){
  if(!isSameOrigin(request))return reply(403,{error:"forbidden"});
  return run("check");
}
