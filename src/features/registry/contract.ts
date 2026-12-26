export const registryResources = ["applications","projects","servers","services","databases","environments","data-sources"] as const;
export type RegistryResource = typeof registryResources[number];
export const isRegistryResource = (s: string): s is RegistryResource => registryResources.some(r=>r===s);
export type RegistryRow = Record<string, string | boolean | null> & {id:string;updated_at:string};
export type RegistryList = {rows:RegistryRow[];hasMore:boolean;source:string;canWrite:boolean};
export type RegistryResult = {ok:true;data:RegistryList}|{ok:false;error:string};
export const lifecycle = ["active","inactive","maintenance","deprecated","archived","unknown"];
type Field = { key:string; required?:boolean; values?:string[]; relation?:RegistryResource; readonlyOnEdit?:boolean };
const name:Field={key:"name",required:true};
const status:Field={key:"status",values:lifecycle};
const system:Field={key:"system_id",relation:"services"};
const environment:Field={key:"environment_id",relation:"environments"};
export const fields:Record<RegistryResource,Field[]> = {
  applications:[],
  projects:[name,{key:"slug",readonlyOnEdit:true},{key:"description"},{key:"status"}],
  servers:[name,{key:"provider",required:true},{key:"region"},{key:"hostname"},{key:"source_ref",required:true},system,environment,{key:"application_id",relation:"applications"},{key:"project_id",relation:"projects"},status],
  services:[name,{key:"code"},{key:"description"},status,{key:"criticality",values:["critical","high","medium","low","unknown"]}],
  databases:[name,{key:"code"},{key:"engine"},{key:"version"},system,environment,status],
  environments:[name,{key:"code"},{key:"kind",values:["production","staging","development","testing","sandbox","dr","other"]},{key:"region"},{...system,readonlyOnEdit:true},status],
  "data-sources":[name,{key:"code"},{key:"kind",values:["api","file_store","object_storage","queue","cache","warehouse","vector_store","spreadsheet","other"]},{key:"region"},system,status]
};
export function rowName(row:RegistryRow,locale:string){
  return String(row.name || (locale==="ar"?row.name_ar:row.name_en) || row.name_en || row.id);
}
export function rowState(row:RegistryRow){return String(row.status ?? (typeof row.is_active==="boolean"?(row.is_active?"active":"inactive"):"unknown"));}
