"use client";
import {useEffect,useState} from "react";
import {useLocale,useTranslations} from "next-intl";
import {Card} from "@/components/ui/card";
import {Button} from "@/components/ui/button";
import {Link} from "@/i18n/navigation";
import {isStale,monitoringTotals,statusClass,type MonitoringSection,type Snapshot,type Rows,type Incident} from "@/features/monitoring/contract";
export default function MonitoringPanel({section,initial}:{section:MonitoringSection;initial:Snapshot|null}){
 const t=useTranslations("monitoringCenter"),locale=useLocale();
 const [data,setData]=useState(initial),[busy,setBusy]=useState(false),[error,setError]=useState(!initial);
 const [clock,setClock]=useState<number>(initial?Date.parse(initial.checkedAt):0);
 useEffect(()=>{const timer=setInterval(()=>setClock(Date.now()),15000);return ()=>clearInterval(timer);},[]);
 const now=new Date(Math.max(clock,data?Date.parse(data.checkedAt):0)).toISOString();
 const fmt=(v:string|null)=>v&&Number.isFinite(Date.parse(v))?new Intl.DateTimeFormat(locale==="ar"?"ar-EG":"en-GB",{dateStyle:"medium",timeStyle:"medium",timeZone:"Africa/Cairo"}).format(new Date(v)):"—";
 const state=(s:string)=>t.has("state."+s)?t("state."+s):t("state.unknown");
 const badge=(s:string)=><span className={`rounded-full px-2 py-1 text-xs ${statusClass(s)}`}>{state(s)}</span>;
 const name=(id:string)=>data?.services.find(x=>x.id===id)?.name??id;
 const empty=<p className="text-sm text-gray-500 dark:text-gray-400">{t("empty")}</p>;
 function source<T>(r:Rows<T>,label:string){return <p className="text-xs text-gray-500 dark:text-gray-400">{label} · {r.available?t(r.hasMore?"partial":"available"):t("unavailable")}</p>;}
 async function refresh(check:boolean){
   setBusy(true);setError(false);
   try{
     const r=await fetch("/api/monitoring",{method:check?"POST":"GET",credentials:"same-origin",cache:"no-store"});
     if(!r.ok)throw Error("unavailable");
     setData(await r.json() as Snapshot);
   }catch{setError(true);setData(null);}finally{setBusy(false);}
 }
 const incidents=(r:Rows<Incident>)=>r.rows.length?r.rows.map(i=><div key={i.id} className="space-y-2 border-t border-gray-200 pt-3 dark:border-gray-800"><div className="flex flex-wrap justify-between gap-2"><h3 className="font-medium">{name(i.target_id)}</h3>{badge(i.last_state)}</div><p className="text-sm">{t("initialState")}: {state(i.initial_state)} · {t("observations")}: {i.observations}</p><p className="text-xs text-gray-500 dark:text-gray-400">{t("opened")}: {fmt(i.opened_at)} · {t("lastSeen")}: {fmt(i.last_seen_at)}{i.closed_at?" · "+t("recovered")+": "+fmt(i.closed_at):""}</p></div>):r.available?empty:null;
 const totals=monitoringTotals(data?.services??[],now);
 return <div className="space-y-5">
   <Card><div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-gray-600 dark:text-gray-300">{t("intro")}</p><div className="flex gap-2"><Button variant="outline" disabled={busy} onClick={()=>void refresh(false)}>{busy?t("loading"):t("refresh")}</Button>{data?.canCheck&&<Button disabled={busy} onClick={()=>void refresh(true)}>{t("check")}</Button>}</div></div>
   <div className="flex flex-wrap gap-4 text-sm text-brand-500 dark:text-brand-300"><Link href="/monitoring">{t("monitoring")}</Link><Link href="/notifications">{t("notifications")}</Link><Link href="/audit-logs">{t("audit")}</Link></div>
   {error&&<p role="alert" className="text-red-600 dark:text-red-400">{t("unavailable")}</p>}
   {data&&<p className="text-xs text-gray-500 dark:text-gray-400">{t("snapshot")}: {fmt(data.checkedAt)} · {t("manual")}</p>}</Card>
   {data&&section==="monitoring"&&<>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">{[[t("targets"),data.services.length],[t("healthyNow"),totals.healthy],[t("reachableNow"),totals.reachable],[t("attentionNow"),totals.attention],[t("unknownNow"),totals.unknown]].map(([label,count])=><Card key={label}><p className="text-sm text-gray-500 dark:text-gray-400">{label}</p><p className="text-2xl font-semibold">{count}</p></Card>)}</div>
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{data.services.map(s=><Card key={s.id}><div className="flex items-center justify-between gap-2"><h2 className="font-medium">{s.name}</h2>{badge(s.available&&s.last&&!isStale(s.last.checked_at,now)?s.last.state:"unknown")}</div><p className="break-all text-xs text-gray-500 dark:text-gray-400">{s.url}</p>{s.last&&<><p className="text-sm">HTTP {s.last.http_status??"—"} · {s.last.duration_ms} ms</p><p className="text-xs">{t("lastSeen")}: {fmt(s.last.checked_at)}</p>{isStale(s.last.checked_at,now)&&<p className="text-sm text-amber-700 dark:text-amber-300">{t("stale")}</p>}</>}{!s.available&&<p className="text-sm">{t("unavailable")}</p>}{s.available&&!s.last&&<p className="text-sm">{t("never")}</p>}</Card>)}</div>
    <Card><h2 className="font-semibold">{t("history")}</h2>{source(data.history,"public.az_admin_monitor_checks")}{data.history.rows.map(c=><div key={c.id} className="flex flex-wrap justify-between gap-2 border-t border-gray-200 pt-2 text-sm dark:border-gray-800"><span>{name(c.target_id)} · {fmt(c.checked_at)}</span><span>HTTP {c.http_status??"—"} · {c.duration_ms} ms</span>{badge(c.state)}</div>)}{data.history.available&&!data.history.rows.length&&empty}</Card>
   </>}
   {data&&section==="notifications"&&<><Card><h2 className="font-semibold">{t("open")}</h2>{source(data.open,"public.az_admin_monitor_incidents")}{incidents(data.open)}</Card><Card><h2 className="font-semibold">{t("closed")}</h2>{source(data.closed,"public.az_admin_monitor_incidents")}{incidents(data.closed)}</Card></>}
   {data&&section==="audit-logs"&&<><Card><h2 className="font-semibold">{t("audit")}</h2>{source(data.audit,"public.audit_logs")}{data.audit.rows.map(r=><div key={r.id} className="flex flex-wrap justify-between gap-2 border-t border-gray-200 pt-2 text-sm dark:border-gray-800"><span>{r.table_name??"—"} · {r.action??"—"}</span><span>{fmt(r.created_at)}</span></div>)}{data.audit.available&&!data.audit.rows.length&&empty}</Card><Card><h2 className="font-semibold">{t("webhooks")}</h2>{source(data.webhooks,"public.webhook_logs")}{data.webhooks.rows.map(r=><div key={r.id} className="flex flex-wrap justify-between gap-2 border-t border-gray-200 pt-2 text-sm dark:border-gray-800"><span>#{r.id} · HTTP {r.response_status??"—"} · {r.processing_time_ms??"—"} ms</span><span>{fmt(r.received_at)} · {t("processed")}: {fmt(r.processed_at)}</span></div>)}{data.webhooks.available&&!data.webhooks.rows.length&&empty}</Card></>}
 </div>;
}
