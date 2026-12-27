import { getInfrastructure } from "@/server/infrastructure/service";
export const dynamic="force-dynamic";
export async function GET(){
  const result=await getInfrastructure();
  return Response.json(result.data,{status:result.status,headers:{"Cache-Control":"private, no-store"}});
}
