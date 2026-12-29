"use client";
import { useState } from "react";
import { useTranslations,useLocale } from "next-intl";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Link } from "@/i18n/navigation";
import { aiLinks,type AISection,type AIInventory,type AIAgent,type AIState } from "@/features/ai/contract";
import AILinkForm from "./link-form";
const tone=(s:AIState)=>s==="available"?"bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300":s==="unavailable"||s==="invalid_response"?"bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300":"bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300";
export default function AIPanel({section,initial}:{section:AISection;initial:AIInventory|null}){
 const t=useTranslations("aiCenter"),locale=useLocale();
 const [data,setData]=useState(initial),[busy,setBusy]=useState(false),[error,setError]=useState(!initial),[query,setQuery]=useState(""),[filter,setFilter]=useState(""),[edit,setEdit]=useState<AIAgent|null>(null);
 const fmt=(s:string|null)=>s&&Number.isFinite(Date.parse(s))?new Intl.DateTimeFormat(locale==="ar"?"ar-EG":"en-GB",{dateStyle:"medium",timeStyle:"medium",timeZone:"Africa/Cairo"}).format(new Date(s)):"—";
 const match=(name:string,provider:string,id:string)=>[name,provider,id].some(v=>v.toLowerCase().includes(query.toLowerCase()))&&(!filter||provider===filter);
 async function refresh(){setBusy(true);setError(false);try{const r=await fetch("/api/ai",{credentials:"same-origin",cache:"no-store"});if(!r.ok)throw Error("unavailable");setData(await r.json());return true;}catch{setData(null);setError(true);return false;}finally{setBusy(false);}}
 const agents=data?.agents.filter(a=>match(a.name,a.provider,a.id))??[],models=data?.models.filter(m=>match(m.name,m.provider,m.id))??[];
 const providers=[...new Set((section==="agents"?data?.agents:data?.models)?.map(a=>a.provider)??[])];
 return <div className="space-y-5">
   <Card><div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-gray-600 dark:text-gray-300">{t("intro")}</p><Button variant="outline" disabled={busy} onClick={()=>void refresh()}>{busy?t("checking"):t("refresh")}</Button></div>
     <div className="flex gap-4 text-sm text-brand-500 dark:text-brand-300"><Link href="/agents">{t("agents")}</Link><Link href="/models">{t("models")}</Link></div>
     {error&&<p role="alert" className="text-red-600 dark:text-red-400">{t("unavailable")}</p>}
     {data&&<div className="grid gap-3 sm:grid-cols-3">{[[t("agents"),data.agents.length],[t("models"),data.models.length],[t("verified"),data.sources.filter(s=>s.state==="available").length]].map(([label,count])=><div key={label} className="rounded-lg bg-alazab-surface p-4 dark:bg-gray-800"><p className="text-sm text-gray-500 dark:text-gray-400">{label}</p><p className="text-2xl font-semibold">{count}</p></div>)}</div>}
   </Card>
   {data&&<>
     <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{data.sources.map(s=><Card key={s.id}><div className="flex items-center justify-between gap-2"><h2 className="font-medium">{s.label}</h2><span className={`rounded-full px-2 py-1 text-xs ${tone(s.state)}`}>{t("state."+s.state)}</span></div><p className="text-sm text-gray-500 dark:text-gray-400">{t("records")}: {s.count} · HTTP {s.httpStatus??"—"}</p><p className="text-xs">{fmt(s.checkedAt)}{s.hasMore?" · "+t("partial"):""}</p></Card>)}</div>
     <Card><div className="flex flex-wrap gap-3"><div className="min-w-48 flex-1"><Input value={query} onChange={e=>setQuery(e.target.value)} placeholder={t("search")} aria-label={t("search")}/></div><select value={filter} onChange={e=>setFilter(e.target.value)} aria-label={t("provider")} className="h-11 rounded-lg border border-gray-300 bg-white px-3 dark:border-gray-700 dark:bg-gray-900"><option value="">{t("allProviders")}</option>{providers.map(p=><option key={p}>{p}</option>)}</select></div>
       {section==="agents"?agents.map(a=>{const l=data.links.find(r=>r.source===a.source&&r.agent_id===a.id);return <div key={a.source+":"+a.id} className="flex flex-wrap justify-between gap-3 border-t border-gray-200 pt-4 dark:border-gray-800"><div className="min-w-0 space-y-1"><h3 className="font-semibold">{a.name}</h3><p className="break-all text-xs text-gray-500 dark:text-gray-400">{a.source} · {a.id}</p><p className="text-sm">{a.provider} · {a.active===null?t("unknown"):t(a.active?"registeredActive":"registeredInactive")}</p>{a.providerAgentId&&a.source==="azabot"&&<p className="text-xs">{a.providerAgentId}</p>}{a.deployment&&<p className="text-sm">{t("deployment")}: {a.deployment}</p>}{a.voiceId&&<p className="break-all text-xs">Voice ID: {a.voiceId}</p>}{l&&<div className="text-xs text-gray-600 dark:text-gray-300">{aiLinks.map(k=><p key={k}>{t(k)}: {data.relations[k].find(r=>r.id===l[k])?.name??l[k]??"—"}</p>)}<p>{t("modelAssignment")}: {l.model_id??"—"}</p></div>}</div>{data.canManage&&data.linksAvailable&&<Button size="sm" variant="outline" onClick={()=>setEdit(a)}>{t("edit")}</Button>}</div>;}):models.map(m=><div key={m.source+":"+m.id} className="flex flex-wrap items-start justify-between gap-3 border-t border-gray-200 pt-4 dark:border-gray-800"><div><h3 className="font-semibold break-all">{m.name}</h3><p className="text-sm text-gray-500 dark:text-gray-400">{m.provider} · {m.source}</p>{m.role&&<p className="text-xs">{m.role}</p>}{m.sizeBytes!==null&&<p className="text-sm">{(m.sizeBytes/1073741824).toFixed(2)} GiB</p>}</div><span className={`rounded-full px-2 py-1 text-xs ${tone(m.evidence==="installed"?"available":"configured")}`}>{t(m.evidence)}</span></div>)}
       {!(section==="agents"?agents:models).length&&<p className="text-sm text-gray-500 dark:text-gray-400">{t("empty")}</p>}
       {!data.linksAvailable&&section==="agents"&&<p className="text-sm text-amber-700 dark:text-amber-300">{t("linksUnavailable")}</p>}
       {data.hasMoreRelations&&<p className="text-sm text-amber-700 dark:text-amber-300">{t("partial")}</p>}
     </Card>
     {edit&&data.canManage&&data.linksAvailable&&<Card><AILinkForm key={edit.source+edit.id} agent={edit} data={data} onSaved={refresh} onClose={()=>setEdit(null)}/></Card>}
     {section==="agents"&&<Card><h2 className="font-semibold">{t("configuredAgentRefs")}</h2><p className="text-sm text-gray-500 dark:text-gray-400">{t("configuredAgentHint")}</p>{data.agentReferences.map(a=><div key={a.provider+":"+a.id} className="flex flex-wrap justify-between gap-3 border-t border-gray-200 pt-3 text-sm dark:border-gray-800"><div><p className="font-medium">{a.id}</p><p className="text-xs text-gray-500 dark:text-gray-400">{a.provider} · {a.roles.join(", ")}</p></div><span className="text-xs">{t(a.registered?"matchedRegistry":"referenceOnly")}</span></div>)}</Card>}
     {section==="models"&&<Card><h2 className="font-semibold">{t("recordedSettings")}</h2>{data.settings.map(s=><div key={s.id} className="border-t border-gray-200 pt-3 text-sm dark:border-gray-800"><p>{s.provider??"—"} · {s.environment??"—"} · {s.enabled===null?t("unknown"):t(s.enabled?"registeredActive":"registeredInactive")}</p><p>{t("recordedStatus")}: {s.connectionStatus??"—"} · {fmt(s.lastCheck)}</p><p>{t("updated")}: {fmt(s.updatedAt)}</p></div>)}</Card>}
   </>}
 </div>;
}
