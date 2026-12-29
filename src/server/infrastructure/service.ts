import "server-only";
import { getAdminSession } from "@/server/auth/session";
import { canAccessSection } from "@/features/auth/contract";
import { listRegistry } from "@/server/registry/client";
import { checkServices,readFleetMetrics,readProjectInventory,type InfrastructureSnapshot,type RegistryResource,type RegistryInventory } from "@/features/infrastructure/contract";
import { observedProjects,observedHosts } from "./observed-projects";

const resources:RegistryResource[]=["servers","services","databases","environments"];
const str=(v:unknown)=>typeof v==="string"?v:null;
async function registryInventory(resource:RegistryResource):Promise<RegistryInventory>{
  try{
    const result=await listRegistry(resource);
    if(result.ok)return {resource,state:"available",source:result.data.source,hasMore:result.data.hasMore,rows:result.data.rows.map(r=>({
      id:r.id,name:str(r.name)||r.id,code:str(r.code),status:str(r.status)||"unknown",
      systemId:str(r.system_id),environmentId:str(r.environment_id),provider:str(r.provider),region:str(r.region),hostname:str(r.hostname)
    }))};
  }catch{/* no synthetic data */}
  return {resource,state:"unavailable",source:null,hasMore:false,rows:[]};
}
// The external collectors are read-only, shared for a short interval to avoid
// excessive requests. Registry reads remain per verified user, never shared.
type External=Pick<InfrastructureSnapshot,"services"|"projects"|"fleet">;
let last:{until:number;promise:Promise<External>}|null=null;
function externalInventory():Promise<External>{
  if(last&&last.until>Date.now())return last.promise;
  const promise=Promise.all([
    checkServices(),
    readProjectInventory(observedProjects,process.env.AZ_INFRA_SUPABASE_ACCESS_TOKENS),
    readFleetMetrics(process.env.AZ_INFRA_SUPCLOUD_METRICS_TOKEN),
  ]).then(([services,projects,fleet])=>({services,projects,fleet}));
  last={until:Date.now()+30000,promise};
  return promise;
}
export async function getInfrastructure():Promise<{status:200;data:InfrastructureSnapshot}|{status:401|403|503;data:{error:string}}>{
  const session=await getAdminSession();
  if(session.status!=="valid")return {status:session.status==="unavailable"?503:session.status==="forbidden"?403:401,data:{error:session.status}};
  if(!canAccessSection(session.identity,"infrastructure"))return {status:403,data:{error:"forbidden"}};
  const [external,registry]=await Promise.all([externalInventory(),Promise.all(resources.map(registryInventory))]);
  return {status:200,data:{checkedAt:new Date().toISOString(),hosts:observedHosts,...external,registry}};
}
