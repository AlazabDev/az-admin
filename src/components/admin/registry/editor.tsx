"use client";
import { useState } from "react";
import { useLocale,useTranslations } from "next-intl";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { fields,rowName,type RegistryResource,type RegistryRow } from "@/features/registry/contract";
import { callRegistry } from "./client";

export default function RegistryEditor({resource,row,schema,onCancel,onSaved}:{resource:RegistryResource;row:RegistryRow|null;schema:typeof fields[RegistryResource];onCancel:()=>void;onSaved:()=>void}){
  const t=useTranslations("registry");const locale=useLocale();
  const [values,setValues]=useState<Record<string,string>>(()=>Object.fromEntries(schema.map(f=>[f.key,String(row?.[f.key]??"")])));
  const [options,setOptions]=useState<Partial<Record<RegistryResource,RegistryRow[]>>>({});
  const [lookupError,setLookupError]=useState("");
  const [busy,setBusy]=useState(false);const [error,setError]=useState("");
  const set=(key:string,value:string)=>setValues(prev=>({...prev,[key]:value,...(key==="system_id"?{environment_id:""}:{})}));
  async function lookup(relation:RegistryResource){
    if(options[relation])return;
    const all:RegistryRow[]=[];
    for(let offset=0;offset<10000;offset+=100){
      const result=await callRegistry({resource:relation,action:"list",offset});
      if(!result.ok||!Array.isArray(result.payload.rows)){setLookupError(t("errors.unavailable"));return;}
      all.push(...result.payload.rows);
      if(!result.payload.hasMore){setOptions(prev=>({...prev,[relation]:all}));setLookupError("");return;}
    }
    setLookupError(t("errors.unavailable"));
  }
  async function save(e:React.FormEvent<HTMLFormElement>){
    e.preventDefault();setBusy(true);setError("");
    const changed=Object.fromEntries(schema.filter(f=>!(row&&f.readonlyOnEdit)).filter(f=>row?values[f.key]!==String(row[f.key]??""):!!values[f.key]).map(f=>[f.key,f.relation?values[f.key]||null:values[f.key]]));
    if(!Object.keys(changed).length){setBusy(false);setError("invalid");return;}
    const result=await callRegistry({action:"save",resource,id:row?.id??null,expectedUpdatedAt:row?.updated_at,fields:changed});
    setBusy(false);
    if(result.ok)onSaved();else setError(String(result.payload?.error||"unavailable"));
  }
  return <Card><h2 className="font-semibold">{t(row?"edit":"add")}</h2>
    {resource==="projects"&&!row&&<p className="text-sm text-gray-500">{t("projectDraft")}</p>}
    <form className="space-y-4" onSubmit={save}>
      <div className="grid gap-4 sm:grid-cols-2">{schema.map(f=>{
        const disabled=!!(row&&f.readonlyOnEdit)||busy;
        const id="registry-"+f.key;const value=values[f.key]||"";
        const choices=f.relation?(options[f.relation]||[]).filter(x=>f.key!=="environment_id"||x.system_id===values.system_id):[];
        return <div key={f.key} className="space-y-1"><label htmlFor={id} className="text-sm font-medium">{t("field."+f.key)}</label>
          {f.relation?<div className="flex gap-2"><select id={id} disabled={disabled} onFocus={()=>void lookup(f.relation!)} value={value} onChange={e=>set(f.key,e.target.value)} className="min-w-0 flex-1 rounded-lg border border-gray-300 bg-white px-2 py-2 text-sm dark:border-gray-700 dark:bg-gray-900"><option value="">{t("none")}</option>{value&&!choices.some(x=>x.id===value)&&<option value={value}>{value}</option>}{choices.map(x=><option key={x.id} value={x.id}>{rowName(x,locale)}</option>)}</select></div>:
          f.values?<select id={id} disabled={disabled} value={value} onChange={e=>set(f.key,e.target.value)} className="w-full rounded-lg border border-gray-300 bg-white px-2 py-2 text-sm dark:border-gray-700 dark:bg-gray-900"><option value="">{t("none")}</option>{f.values.map(x=><option key={x} value={x}>{t.has("states."+x)?t("states."+x):x}</option>)}</select>:
          <Input id={id} disabled={disabled} required={f.required||(!row&&f.key==="slug")} maxLength={f.key==="description"?2000:f.key==="source_ref"?500:160} value={value} onChange={e=>set(f.key,e.target.value)}/>}
        </div>;
      })}</div>
      {lookupError&&<p role="alert" className="text-sm text-red-700 dark:text-red-300">{lookupError}</p>}
      {error&&<p role="alert" className="text-sm text-red-700 dark:text-red-300">{t.has("errors."+error)?t("errors."+error):t("errors.unavailable")}</p>}
      <div className="flex gap-2"><Button type="submit" disabled={busy}>{t("save")}</Button><Button type="button" variant="outline" disabled={busy} onClick={onCancel}>{t("cancel")}</Button></div>
    </form>
  </Card>;
}
