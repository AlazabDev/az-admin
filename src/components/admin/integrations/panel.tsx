"use client";
import { useState } from "react";
import { useTranslations,useLocale } from "next-intl";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Link } from "@/i18n/navigation";
import type { IntegrationSnapshot,IntegrationSection,CheckState } from "@/features/integrations/contract";
import SettingsForm from "./settings-form";

const tone=(state:CheckState)=>state==="healthy"?"bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300":state==="unavailable"||state==="invalid_response"?"bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300":"bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300";
export default function IntegrationPanel({section,initial}:{section:IntegrationSection;initial:IntegrationSnapshot|null}){
  const t=useTranslations("integrationCenter"),locale=useLocale();
  const [data,setData]=useState(initial),[busy,setBusy]=useState(false),[error,setError]=useState(!initial),[query,setQuery]=useState(""),[editing,setEditing]=useState<string|null>(null);
  const fmt=(value:string)=>new Intl.DateTimeFormat(locale==="ar"?"ar-EG":"en-GB",{dateStyle:"medium",timeStyle:"medium",timeZone:"Africa/Cairo"}).format(new Date(value));
  const matches=(s:string)=>s.toLowerCase().includes(query.toLowerCase());
  const pill=(state:CheckState)=><span className={`rounded-full px-2 py-1 text-xs font-medium ${tone(state)}`}>{t("state."+state)}</span>;
  async function refresh(){
    setBusy(true);setError(false);
    try{
      const response=await fetch("/api/integrations?section="+section,{cache:"no-store",credentials:"same-origin"});
      if(!response.ok)throw Error("unavailable");
      setData(await response.json());
    }catch{setData(null);setError(true);}finally{setBusy(false);}
  }
  const inventory=data?.inventory;
  const editButton=(target:string)=>data?.canManage&&inventory?.available?<Button size="sm" variant="outline" onClick={()=>setEditing(target)}>{t("edit")}</Button>:null;
  function relations(target:string){
    const setting=inventory?.settings.find(r=>r.target_id===target);
    if(!setting||!inventory)return <span className="text-gray-500 dark:text-gray-400">{t("unlinked")}</span>;
    return <div className="grid gap-1 text-xs text-gray-600 dark:text-gray-300">
      {(["application_id","system_id","environment_id","project_id"] as const).map(k=><span key={k}>{t(k)}: {inventory.relations[k].find(r=>r.id===setting[k])?.name??setting[k]??"—"}</span>)}
      <span>{t("owner_id")}: {setting.owner_id??"—"}</span>
    </div>;
  }
  const legacy=section==="webhooks"?inventory?.webhooks:section==="integrations"?inventory?.integrations:undefined;
  return <div className="space-y-5">
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-gray-600 dark:text-gray-300">{t("intro")}</p>
        <Button variant="outline" disabled={busy} onClick={()=>void refresh()}>{busy?t("checking"):t("refresh")}</Button>
      </div>
      <div className="flex flex-wrap gap-3 text-sm text-brand-500 dark:text-brand-300">
        <Link href="/integrations">{t("all")}</Link><Link href="/api-gateway">API</Link><Link href="/mcp">MCP</Link><Link href="/webhooks">Webhooks</Link>
        {data?.canManage&&<Link href="/secrets">{t("secrets")}</Link>}
      </div>
      <Input value={query} onChange={e=>setQuery(e.target.value)} placeholder={t("search")} aria-label={t("search")}/>
      {error&&<p role="alert" className="text-red-600 dark:text-red-400">{t("unavailable")}</p>}
      {inventory&&!inventory.available&&<p role="status" className="text-amber-700 dark:text-amber-300">{t("registryUnavailable")}</p>}
      {inventory?.hasMore&&<p className="text-sm text-amber-700 dark:text-amber-300">{t("partial")}</p>}
    </Card>
    {section!=="webhooks"&&data&&<div className="grid gap-4 lg:grid-cols-2">
      {data.checks.filter(c=>matches(c.name+" "+c.url)).map(c=><Card key={c.id}>
        <div className="flex items-center justify-between gap-3"><h2 className="font-semibold">{c.name}</h2>{pill(c.state)}</div>
        <p dir="ltr" className="break-all text-sm text-gray-500 dark:text-gray-400">{c.url}</p>
        <p className="text-sm">{t("http")}: {c.httpStatus??"—"} · {c.durationMs} ms · {fmt(c.checkedAt)}</p>
        {relations(c.id)}{editButton(c.id)}
      </Card>)}
    </div>}
    {legacy&&inventory?.available&&<Card><h2 className="font-semibold">{section==="webhooks"?t("webhooks"):t("registered")}</h2>
      {!legacy.length&&<p>{t("empty")}</p>}
      {legacy.filter(r=>matches(r.type??r.id)).map(r=>{
        const target=(section==="webhooks"?"webhook:":"integration:")+r.id;
        return <div key={r.id} className="flex flex-wrap items-start justify-between gap-3 border-t border-gray-200 pt-3 dark:border-gray-800">
          <div className="min-w-0"><p className="font-medium">{r.type??r.id}</p><p className="break-all text-xs text-gray-500 dark:text-gray-400">{r.id}</p><p className="text-sm">{t(r.is_active?"enabled":"disabled")} · {t("project_id")}: {inventory.relations.project_id.find(p=>p.id===r.project_id)?.name??r.project_id??"—"}</p>{relations(target)}</div>
          {editButton(target)}
        </div>;
      })}
      <p className="text-xs text-gray-500 dark:text-gray-400">{t("registeredHint")}</p>
    </Card>}
    {section==="webhooks"&&inventory?.available&&<Card><h2 className="font-semibold">{t("deliveryLogs")}</h2>
      {!inventory.logs.length&&<p>{t("empty")}</p>}
      {inventory.logs.map(log=><p key={log.id} className="border-b border-gray-200 py-2 text-sm dark:border-gray-800">#{log.id} · HTTP {log.response_status??"—"} · {log.processing_time_ms??"—"} ms · {log.received_at?fmt(log.received_at):"—"}</p>)}
    </Card>}
    {section==="webhooks"&&inventory?.available&&<Card><h2 className="font-semibold">{t("receivedEvents")}</h2>
      {!inventory.events.length&&<p>{t("empty")}</p>}
      {inventory.events.map(event=><p key={event.id} className="border-b border-gray-200 py-2 text-sm dark:border-gray-800">{event.source} · {event.created_at?fmt(event.created_at):"—"}</p>)}
    </Card>}
    {section==="secrets"&&data&&<Card><h2 className="font-semibold">{t("secretRefs")}</h2><p className="text-sm">{t("secretHint")}</p>{!data.secretReferences.length&&<p className="text-sm text-amber-700 dark:text-amber-300">{t("registryUnavailable")}</p>}
      {data.secretReferences.map(ref=><div key={ref.target} className="flex flex-wrap justify-between gap-2 border-t border-gray-200 pt-3 dark:border-gray-800"><code className="break-all text-xs">{ref.reference}</code>{pill(ref.configured?"reachable":"not_configured")}</div>)}
      <a href="https://env.alazab.com" target="_blank" rel="noreferrer" className="text-brand-500 dark:text-brand-300">{t("openVault")}</a>
    </Card>}
    {editing&&inventory?.available&&data?.canManage&&<Card><SettingsForm key={editing} target={editing} inventory={inventory} onSaved={refresh} onClose={()=>setEditing(null)}/></Card>}
    {section!=="webhooks"&&inventory&&<Card><h2 className="font-semibold">{t("history")}</h2><p className="text-xs text-gray-500 dark:text-gray-400">{t("historyHint")}</p>{!data?.historySaved&&<p className="text-sm text-amber-700 dark:text-amber-300">{t("historyUnavailable")}</p>}
      {inventory.history.filter(r=>section==="integrations"||section==="secrets"||(section==="mcp"?r.target_id.endsWith("mcp")||r.target_id==="mcp-gateway":["n8n","elevenlabs"].includes(r.target_id))).slice(0,20).map((r,i)=><div key={r.target_id+r.checked_at+i} className="flex flex-wrap items-center gap-3 border-t border-gray-200 pt-2 text-sm dark:border-gray-800"><span>{r.target_id}</span>{pill(r.state)}<span>HTTP {r.http_status??"—"} · {r.duration_ms} ms · {fmt(r.checked_at)}</span></div>)}
    </Card>}
  </div>;
}
