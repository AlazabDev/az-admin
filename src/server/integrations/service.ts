import "server-only";
import { getAdminSession } from "@/server/auth/session";
import { canAccessSection } from "@/features/auth/contract";
import { registryRequest } from "@/server/registry/client";
import type { IntegrationInventory,IntegrationSnapshot,IntegrationSection,IntegrationHistory,IntegrationCheck } from "@/features/integrations/contract";
import { checkIntegrations } from "./probes";

const empty=():IntegrationInventory=>({available:false,integrations:[],webhooks:[],logs:[],events:[],settings:[],history:[],relations:{application_id:[],system_id:[],environment_id:[],project_id:[]},hasMore:false});
const cache=new Map<IntegrationSection,{until:number;promise:Promise<IntegrationCheck[]>}>();
type ProbeResult=Pick<IntegrationSnapshot,"checks"|"secretReferences"|"historySaved">&{history:IntegrationHistory[]};
function fallback(section:IntegrationSection){
  const previous=cache.get(section);
  if(previous&&previous.until>Date.now())return previous.promise;
  // Unauthenticated public checks only: no provider secrets reside in the Next runtime.
  const promise=checkIntegrations(section,{});
  cache.set(section,{until:Date.now()+30000,promise});return promise;
}
async function checked(section:IntegrationSection):Promise<ProbeResult>{
  const result=await registryRequest({resource:"integration-center",action:"check",section});
  if(result.status===200){
    const d=result.data as ProbeResult;
    if(Array.isArray(d?.checks)&&Array.isArray(d.history)&&Array.isArray(d.secretReferences)&&typeof d.historySaved==="boolean")return d;
  }
  const checks=await fallback(section);
  return {checks,history:[],historySaved:false,secretReferences:[]};
}
export async function getIntegrationCenter(section:IntegrationSection):Promise<{status:200;data:IntegrationSnapshot}|{status:401|403|503;data:{error:string}}>{
  const session=await getAdminSession();
  if(session.status!=="valid")return {status:session.status==="unavailable"?503:session.status==="forbidden"?403:401,data:{error:session.status}};
  if(!canAccessSection(session.identity,section))return {status:403,data:{error:"forbidden"}};
  const [external,result]=await Promise.all([checked(section),registryRequest({resource:"integration-center",action:"list"})]);
  let inventory=empty();
  if(result.status===200){
    const d=result.data as IntegrationInventory;
    if(Array.isArray(d?.integrations)&&Array.isArray(d.webhooks)&&Array.isArray(d.logs)&&Array.isArray(d.events)&&Array.isArray(d.settings)&&d.relations&&typeof d.hasMore==="boolean")
      inventory={...d,available:true,history:[]};
  }
  inventory.history=external.history;
  return {status:200,data:{checks:external.checks,inventory,canManage:session.identity.owner,secretReferences:external.secretReferences,historySaved:external.historySaved}};
}
