import { isSameOrigin } from "@/server/auth/session";
import { registryRequest } from "@/server/registry/client";
import { isRegistryResource } from "@/features/registry/contract";

function respond(data:unknown,status:number){return Response.json(data,{status,headers:{"Cache-Control":"no-store"}});}
export async function POST(request:Request){
  if(!isSameOrigin(request))return respond({error:"forbidden"},403);
  if(Number(request.headers.get("content-length")||0)>16000)return respond({error:"invalid"},413);
  let body;
  try{
    const raw=await request.text();
    if(raw.length>16000)return respond({error:"invalid"},413);
    body=JSON.parse(raw);
  }catch{return respond({error:"invalid"},400);}
  if(!body||typeof body.resource!=="string"||!isRegistryResource(body.resource)||!["list","save"].includes(body.action))return respond({error:"invalid"},400);
  const result=await registryRequest(body);
  return respond(result.data,result.status);
}
