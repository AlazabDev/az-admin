"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { IntegrationInventory,IntegrationSetting } from "@/features/integrations/contract";
const links=["application_id","system_id","environment_id","project_id"] as const;

export default function SettingsForm({target,inventory,onSaved,onClose}:{target:string;inventory:IntegrationInventory;onSaved:()=>Promise<void>;onClose:()=>void}){
  const t=useTranslations("integrationCenter");
  const current=inventory.settings.find(r=>r.target_id===target);
  const [fields,setFields]=useState<Pick<IntegrationSetting,typeof links[number]|"owner_id">>({
    application_id:current?.application_id??null,system_id:current?.system_id??null,environment_id:current?.environment_id??null,
    project_id:current?.project_id??null,owner_id:current?.owner_id??null
  });
  const [busy,setBusy]=useState(false),[error,setError]=useState("");
  async function save(event:React.FormEvent){
    event.preventDefault();setBusy(true);setError("");
    try{
      const response=await fetch("/api/integrations",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({target,fields,expected:current?.updated_at??null})});
      if(!response.ok){setError(t(response.status===409?"conflict":"saveError"));return;}
      await onSaved();onClose();
    }catch{setError(t("saveError"));}finally{setBusy(false);}
  }
  return <form onSubmit={save} className="space-y-4">
    <h3 className="font-semibold">{t("edit")} — {target}</h3>
    <p className="text-sm text-gray-500 dark:text-gray-400">{t("settingsHint")}</p>
    <div className="grid gap-3 sm:grid-cols-2">
      {links.map(key=><label key={key} className="grid gap-1 text-sm">{t(key)}
        <select className="h-11 rounded-lg border border-gray-300 bg-white px-3 dark:border-gray-700 dark:bg-gray-900" value={fields[key]??""} onChange={e=>setFields(f=>({...f,[key]:e.target.value||null}))}>
          <option value="">{t("unlinked")}</option>
          {fields[key]&&!inventory.relations[key].some(r=>r.id===fields[key])?<option value={fields[key]}>{fields[key]}</option>:null}
          {inventory.relations[key].map(r=><option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
      </label>)}
      <label className="grid gap-1 text-sm">{t("owner_id")}<Input value={fields.owner_id??""} onChange={e=>setFields(f=>({...f,owner_id:e.target.value||null}))} pattern="[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}" placeholder="UUID"/></label>
    </div>
    {error&&<p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
    <div className="flex gap-2"><Button type="submit" disabled={busy}>{t("save")}</Button><Button type="button" variant="outline" disabled={busy} onClick={onClose}>{t("cancel")}</Button></div>
  </form>;
}
