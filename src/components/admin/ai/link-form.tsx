"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { aiLinks,type AIAgent,type AIInventory,type AILinkFields } from "@/features/ai/contract";
const selectClass="h-11 rounded-lg border border-gray-300 bg-white px-3 dark:border-gray-700 dark:bg-gray-900";
export default function AILinkForm({agent,data,onSaved,onClose}:{agent:AIAgent;data:AIInventory;onSaved:()=>Promise<boolean>;onClose:()=>void}){
 const t=useTranslations("aiCenter"),current=data.links.find(l=>l.source===agent.source&&l.agent_id===agent.id);
 const [fields,setFields]=useState<AILinkFields>({application_id:current?.application_id??null,system_id:current?.system_id??null,environment_id:current?.environment_id??null,project_id:current?.project_id??null,model_source:current?.model_source??null,model_id:current?.model_id??null});
 const [busy,setBusy]=useState(false),[error,setError]=useState("");
 const modelValue=fields.model_source&&fields.model_id?JSON.stringify([fields.model_source,fields.model_id]):"";
 async function save(e:React.FormEvent){
   e.preventDefault();setBusy(true);setError("");
   try{
     const r=await fetch("/api/ai",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({source:agent.source,agentId:agent.id,fields,expected:current?.updated_at??null})});
     if(!r.ok){setError(t(r.status===409?"conflict":"saveError"));return;}
     if(await onSaved())onClose();else setError(t("refreshError"));
   }catch{setError(t("saveError"));}finally{setBusy(false);}
 }
 return <form onSubmit={save} className="space-y-4">
   <h3 className="font-semibold">{t("edit")} — {agent.name}</h3><p className="text-sm text-gray-500 dark:text-gray-400">{t("assignmentHint")}</p>
   <div className="grid gap-3 sm:grid-cols-2">
     {aiLinks.map(k=><label key={k} className="grid gap-1 text-sm">{t(k)}<select className={selectClass} value={fields[k]??""} onChange={e=>setFields(f=>({...f,[k]:e.target.value||null}))}><option value="">{t("unlinked")}</option>{fields[k]&&!data.relations[k].some(r=>r.id===fields[k])?<option value={fields[k]}>{fields[k]}</option>:null}{data.relations[k].map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></label>)}
     <label className="grid gap-1 text-sm">{t("modelAssignment")}<select className={selectClass} value={modelValue} onChange={e=>{const pair=e.target.value?JSON.parse(e.target.value):[null,null];setFields(f=>({...f,model_source:pair[0],model_id:pair[1]}));}}>
       <option value="">{t("unlinked")}</option>{modelValue&&!data.models.some(m=>m.source===fields.model_source&&m.id===fields.model_id)?<option value={modelValue}>{fields.model_id} ({t("notInCatalog")})</option>:null}
       {data.models.map(m=><option key={JSON.stringify([m.source,m.id])} value={JSON.stringify([m.source,m.id])}>{m.name} — {m.provider}</option>)}</select></label>
   </div>
   {error&&<p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
   <div className="flex gap-2"><Button type="submit" disabled={busy}>{t("save")}</Button><Button type="button" variant="outline" disabled={busy} onClick={onClose}>{t("cancel")}</Button></div>
 </form>;
}
