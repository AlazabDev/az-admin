import { listRegistry } from "@/server/registry/client";
import type { RegistryResource } from "@/features/registry/contract";
import RegistryPanel from "./panel";
export default async function RegistrySection({resource}:{resource:RegistryResource}){
  const initial=await listRegistry(resource);
  return <RegistryPanel resource={resource} initial={initial} />;
}
