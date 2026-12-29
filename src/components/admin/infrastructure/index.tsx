import { getInfrastructure } from "@/server/infrastructure/service";
import InfrastructurePanel from "./panel";
export default async function InfrastructureSection(){
  const result=await getInfrastructure();
  return <InfrastructurePanel initial={result.status===200?result.data:null}/>;
}
