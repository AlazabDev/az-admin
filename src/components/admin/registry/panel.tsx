"use client";
import { useState } from "react";
import { useLocale,useTranslations } from "next-intl";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableHeader,TableBody,TableRow,TableCell } from "@/components/ui/table";
import { fields,rowName,rowState,lifecycle,type RegistryResource,type RegistryList,type RegistryRow,type RegistryResult } from "@/features/registry/contract";
import { AUTH_ISSUER } from "@/features/auth/contract";
import RegistryEditor from "./editor";

import { callRegistry } from "./client";
export default function RegistryPanel({resource,initial}:{resource:RegistryResource;initial:RegistryResult}){
  const t=useTranslations("registry");const locale=useLocale();
  const [data,setData]=useState<RegistryList|null>(initial.ok?initial.data:null);
  const [error,setError]=useState(initial.ok?"":"unavailable");
  const [busy,setBusy]=useState(false);const [offset,setOffset]=useState(0);
  const [query,setQuery]=useState("");const [status,setStatus]=useState("");
  const [selected,setSelected]=useState<RegistryRow|null>(null);
  const [editing,setEditing]=useState<RegistryRow|"new"|null>(null);
  const [notice,setNotice]=useState("");
  const rows=(data?.rows||[]).filter(r=>(!status||rowState(r)===status)&&(!query||Object.values(r).some(v=>String(v??"").toLocaleLowerCase().includes(query.toLocaleLowerCase()))));
  const states=[...new Set((data?.rows||[]).map(rowState))].sort();
  const stateLabel=(s:string)=>lifecycle.includes(s)?t("states."+s):s;
  async function load(page:number){
    setBusy(true);setError("");
    const result=await callRegistry({action:"list",resource,offset:page});
    if(result.ok&&Array.isArray(result.payload.rows)){setData(result.payload);setOffset(page);setSelected(null);}else{setData(null);setError("unavailable");}
    setBusy(false);
  }
  const errorLabel=(code:string)=>t(["invalid","conflict","missing","forbidden","unauthorized","unavailable"].includes(code)?"errors."+code:"errors.unavailable");
  return <div className="space-y-4">
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-gray-500 dark:text-gray-400">{data?data.source:t("sourceUnavailable")}</p>
          <p className="font-medium">{data?t("pageCount",{count:data.rows.length}):t("unavailable")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" disabled={busy} onClick={()=>void load(offset)}>{t("refresh")}</Button>
          {data?.canWrite&&<Button onClick={()=>{setSelected(null);setEditing("new");setNotice("");}}>{t("add")}</Button>}
          {resource==="applications"&&<a className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white" href={AUTH_ISSUER+"/admin/apps"}>{t("manageApps")}</a>}
        </div>
      </div>
      {notice&&<p role="status" className="text-sm text-green-700 dark:text-green-300">{notice}</p>}
      {error&&<p role="alert" className="text-sm text-red-700 dark:text-red-300">{errorLabel(error)}</p>}
      {data&&<>
        <div className="grid gap-3 sm:grid-cols-2">
          <Input value={query} onChange={e=>setQuery(e.target.value)} placeholder={t("search")} aria-label={t("search")}/>
          <select aria-label={t("filter")} className="rounded-lg border border-gray-300 bg-white px-3 text-sm dark:border-gray-700 dark:bg-gray-900" value={status} onChange={e=>setStatus(e.target.value)}><option value="">{t("allStatuses")}</option>{states.map(s=><option key={s} value={s}>{stateLabel(s)}</option>)}</select>
        </div>
        <div className="overflow-x-auto">
          <Table><TableHeader><TableRow className="border-b border-gray-200 text-start dark:border-gray-700">
            {["name","status","updated_at"].map(k=><TableCell key={k} isHeader className="p-3 text-start text-xs text-gray-500">{t("field."+k)}</TableCell>)}
            <TableCell isHeader className="p-3 text-start text-xs text-gray-500">{t("actions")}</TableCell>
          </TableRow></TableHeader><TableBody>{rows.map(row=><TableRow key={row.id} className="border-b border-gray-100 dark:border-gray-800">
            <TableCell className="p-3"><p className="font-medium">{rowName(row,locale)}</p><p className="text-xs text-gray-500">{row.code||row.slug||""}</p></TableCell>
            <TableCell className="p-3"><span className="rounded-full bg-gray-100 px-2 py-1 text-xs dark:bg-gray-800">{stateLabel(rowState(row))}</span></TableCell>
            <TableCell className="p-3 text-sm">{Number.isFinite(Date.parse(row.updated_at))?new Intl.DateTimeFormat(locale==="ar"?"ar-EG":"en-GB",{dateStyle:"medium",timeStyle:"short",timeZone:"Africa/Cairo"}).format(new Date(row.updated_at)):"—"}</TableCell>
            <TableCell className="p-3"><Button size="sm" variant="outline" onClick={()=>{setSelected(row);setEditing(null);}}>{t("details")}</Button></TableCell>
          </TableRow>)}</TableBody></Table>
          {!rows.length&&<p className="p-5 text-center text-sm text-gray-500">{data.rows.length?t("noResults"):t("empty")}</p>}
        </div>
        <div className="flex items-center justify-between">
          <Button variant="outline" disabled={!offset||busy} onClick={()=>void load(Math.max(0,offset-100))}>{t("previous")}</Button>
          <span className="text-sm text-gray-500">{t("page",{page:offset/100+1})}</span>
          <Button variant="outline" disabled={!data.hasMore||busy} onClick={()=>void load(offset+100)}>{t("next")}</Button>
        </div>
      </>}
    </Card>
    {selected&&<Card><div className="flex items-center justify-between gap-3"><h2 className="font-semibold">{rowName(selected,locale)}</h2><div className="flex gap-2">{data?.canWrite&&<Button size="sm" onClick={()=>setEditing(selected)}>{t("edit")}</Button>}<Button size="sm" variant="ghost" onClick={()=>setSelected(null)}>{t("close")}</Button></div></div>
      <dl className="grid gap-4 sm:grid-cols-2">{Object.entries(selected).map(([k,v])=><div key={k}><dt className="text-sm text-gray-500">{t.has("field."+k)?t("field."+k):k}</dt><dd className="break-all text-sm">{typeof v==="boolean"?t(v?"yes":"no"):v||"—"}</dd></div>)}</dl>
    </Card>}
    {editing&&data?.canWrite&&<RegistryEditor key={editing==="new"?"new":editing.id} resource={resource} row={editing==="new"?null:editing} schema={fields[resource]} onCancel={()=>setEditing(null)} onSaved={()=>{setEditing(null);setSelected(null);setNotice(t("saved"));void load(offset);}}/>}
  </div>;
}
