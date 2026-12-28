import "server-only";
import { getAdminSession } from "@/server/auth/session";
import { canAccessSection } from "@/features/auth/contract";
import { registryRequest } from "@/server/registry/client";
import type { AIInventory } from "@/features/ai/contract";
export async function getAIInventory():Promise<{status:200;data:AIInventory}|{status:401|403|503;data:{error:string}}>{
  const session=await getAdminSession();
  if(session.status!=="valid")return {status:session.status==="unavailable"?503:session.status==="forbidden"?403:401,data:{error:session.status}};
  if(!canAccessSection(session.identity,"agents"))return {status:403,data:{error:"forbidden"}};
  const result=await registryRequest({resource:"ai-center",action:"list"});
  const d=result.data as AIInventory;
  if(result.status!==200||!Array.isArray(d?.agents)||!Array.isArray(d.models)||!Array.isArray(d.sources)||!Array.isArray(d.settings)||!Array.isArray(d.agentReferences)||!Array.isArray(d.links)||!d.relations)return {status:503,data:{error:"unavailable"}};
  return {status:200,data:{...d,canManage:session.identity.owner}};
}
