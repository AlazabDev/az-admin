import type { AISection } from "@/features/ai/contract";
import { getAIInventory } from "@/server/ai/service";
import AIPanel from "./panel";
export default async function AICenter({section}:{section:AISection}){
 const result=await getAIInventory();
 return <AIPanel key={section} section={section} initial={result.status===200?result.data:null}/>;
}
