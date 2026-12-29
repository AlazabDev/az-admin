import "server-only";
import { cookies } from "next/headers";
import { cookieSettings, getAdminSession } from "@/server/auth/session";
import { AUTH_PROJECT_URL } from "@/features/auth/contract";
import type { RegistryResource, RegistryResult, RegistryList } from "@/features/registry/contract";

export async function registryRequest(body:Record<string,unknown>):Promise<{status:number;data:unknown}>{
  const session=await getAdminSession();
  if(session.status!=="valid")return {status:session.status==="unavailable"?503:session.status==="forbidden"?403:401,data:{error:session.status}};
  const token=(await cookies()).get(cookieSettings().name)?.value;
  const key=process.env.AZ_AUTH_PUBLISHABLE_KEY;
  if(!token||!key)return {status:503,data:{error:"unavailable"}};
  try{
    const result=await fetch(AUTH_PROJECT_URL+"/functions/v1/az-admin-registry",{method:"POST",cache:"no-store",redirect:"error",signal:AbortSignal.timeout(body.resource==="monitoring-center"?35000:15000),headers:{apikey:key,Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify(body)});
    if(![200,400,401,403,404,409,413].includes(result.status))return {status:503,data:{error:"unavailable"}};
    const data=await result.json();
    if(result.status===404 && data?.error!=="missing")return {status:503,data:{error:"unavailable"}};
    return {status:result.status,data};
  }catch{return {status:503,data:{error:"unavailable"}};}
}
export async function listRegistry(resource:RegistryResource):Promise<RegistryResult>{
  const result=await registryRequest({action:"list",resource});
  if(result.status!==200)return {ok:false,error:"unavailable"};
  const data=result.data as RegistryList;
  if(!Array.isArray(data?.rows)||typeof data.source!=="string"||typeof data.hasMore!=="boolean"||typeof data.canWrite!=="boolean")return {ok:false,error:"unavailable"};
  return {ok:true,data};
}

