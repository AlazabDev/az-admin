import type { IntegrationSection } from "@/features/integrations/contract";
import { getIntegrationCenter } from "@/server/integrations/service";
import IntegrationPanel from "./panel";

export default async function IntegrationCenter({section}:{section:IntegrationSection}){
  const result=await getIntegrationCenter(section);
  return <IntegrationPanel key={section} section={section} initial={result.status===200?result.data:null}/>;
}
