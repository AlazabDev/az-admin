import { registryRequest } from "@/server/registry/client";
import type { MonitoringSection,Snapshot } from "@/features/monitoring/contract";
import MonitoringPanel from "./panel";
export default async function MonitoringCenter({section}:{section:MonitoringSection}){
 const r=await registryRequest({resource:"monitoring-center",action:"list"});
 return <MonitoringPanel key={section} section={section} initial={r.status===200?r.data as Snapshot:null}/>;
}
