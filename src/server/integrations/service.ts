import "server-only";
import { getAdminSession } from "@/server/auth/session";
import { canAccessSection } from "@/features/auth/contract";
import { registryRequest } from "@/server/registry/client";
import type { IntegrationInventory,IntegrationSnapshot,IntegrationSection,IntegrationHistory,IntegrationCheck } from "@/features/integrations/contract";
import { checkIntegrations,secretReferences } from "./probes";

const empty=():IntegrationInventory=>({available:false,integrations:[],webhooks:[],logs:[],events:[],settings:[],history:[],relations:{application_id:[],system_id:[],environment_id:[],project_id:[]},hasMore:false});
const cache=new Map<IntegrationSection,{until:number;promise:Promise<IntegrationCheck[]>}>();
let history:IntegrationHistory[]=[];
function checks(section:IntegrationSection){
  const previous=cache.get(section);
  if(previous&&previous.until>Date.now())return previous.promise;
  const promise=checkIntegrations(section,process.env).then(rows=>{
    history=[...rows.map(r=>({target_id:r.id,state:r.state,http_status:r.httpStatus,duration_ms:r.durationMs,checked_at:r.checkedAt})),...history].slice(0,100);
    return rows;
  });
  cache.set(section,{until:Date.now()+30000,promise});return promise;
}
export async function getIntegrationCenter(section:IntegrationSection):Promise<{status:200;data:IntegrationSnapshot}|{status:401|403|503;data:{error:string}}>{
  const session=await getAdminSession();
  if(session.status!=="valid")return {status:session.status==="unavailable"?503:session.status==="forbidden"?403:401,data:{error:session.status}};
  if(!canAccessSection(session.identity,section))return {status:403,data:{error:"forbidden"}};
  const [external,result]=await Promise.all([checks(section),registryRequest({resource:"integration-center",action:"list"})]);
  let inventory=empty();
  if(result.status===200){
    const d=result.data as IntegrationInventory;
    if(Array.isArray(d?.integrations)&&Array.isArray(d.webhooks)&&Array.isArray(d.logs)&&Array.isArray(d.events)&&Array.isArray(d.settings)&&d.relations&&typeof d.hasMore==="boolean")
      inventory={...d,available:true,history:[]};
  }
  inventory.history=history.filter(r=>section==="secrets"?r.target_id==="infisical":r.target_id!=="infisical");
  return {status:200,data:{checks:external,inventory,canManage:session.identity.owner,secretReferences:section==="secrets"?secretReferences(process.env):[],historySaved:false}};
}
