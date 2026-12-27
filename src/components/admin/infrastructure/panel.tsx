"use client";
import { useState } from "react";
import { useLocale,useTranslations } from "next-intl";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table,TableRow,TableCell,TableHeader,TableBody } from "@/components/ui/table";
import { Link } from "@/i18n/navigation";
import { hostRegistryMatch,projectRegistryMatch,type InfrastructureSnapshot,type State } from "@/features/infrastructure/contract";

const stateColor=(s:State)=>s==="healthy"?"bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300":s==="reachable"?"bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300":s==="unavailable"?"bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300":"bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300";
export default function InfrastructurePanel({initial}:{initial:InfrastructureSnapshot|null}){
  const t=useTranslations("infrastructure");const sidebar=useTranslations("sidebar.items");const locale=useLocale();
  const [data,setData]=useState(initial);const [busy,setBusy]=useState(false);const [error,setError]=useState(!initial);
  const [query,setQuery]=useState("");
  const fmt=(s:string)=>s.length===10?s:Number.isFinite(Date.parse(s))?new Intl.DateTimeFormat(locale==="ar"?"ar-EG":"en-GB",{dateStyle:"medium",timeStyle:"medium",timeZone:"Africa/Cairo"}).format(new Date(s)):s;
  const pill=(s:State)=><span className={`inline-block rounded-full px-2 py-1 text-xs font-medium ${stateColor(s)}`}>{t("state."+s)}</span>;
  async function refresh(){
    setBusy(true);setError(false);
    try{
      const result=await fetch("/api/infrastructure",{cache:"no-store",credentials:"same-origin"});
      if(!result.ok)throw new Error("unavailable");
      setData(await result.json());
    }catch{setData(null);setError(true);}finally{setBusy(false);}
  }
  const projects=(data?.projects.projects??[]).filter(p=>[p.name,p.id,p.region,p.status].some(x=>x.toLowerCase().includes(query.toLowerCase())));
  const systems=data?.registry.find(r=>r.resource==="services")?.rows??[];
  const envs=data?.registry.find(r=>r.resource==="environments")?.rows??[];
  return <div className="space-y-5">
    <Card><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold text-gray-900 dark:text-white">{t("readOnly")}</h2><p className="text-sm text-gray-500 dark:text-gray-400">{data?t("checkedAt",{date:fmt(data.checkedAt)}):t("unavailable")}</p></div><Button variant="outline" disabled={busy} onClick={()=>void refresh()}>{busy?t("checking"):t("refresh")}</Button></div>
      {error&&<p role="alert" className="text-sm text-red-700 dark:text-red-300">{t("unavailable")}</p>}
    </Card>
    {data&&<>
      <Card><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-semibold">{t("services")}</h2><span className="text-sm text-gray-500">{t("probeScope")}</span></div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{data.services.map(s=><article key={s.id} className="rounded-xl border border-gray-200 p-4 dark:border-gray-700">
        <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-medium">{s.name}</h3>{pill(s.state)}</div>
        <p dir="ltr" className="mt-2 break-all text-start text-xs text-gray-500">{s.url}</p>
        <p className="mt-2 text-sm">{t("response",{status:s.httpStatus??"—",ms:s.durationMs})}</p>
        {s.version&&<p className="text-xs text-gray-500">{t("version",{version:s.version})}</p>}
        {s.database!==undefined&&<p className="text-xs text-gray-500">{s.database?t("dbVerified"):t("dbUnhealthy")}</p>}
        <p className="mt-1 text-xs text-gray-500">{fmt(s.checkedAt)}</p>
      </article>)}</div></Card>
      <Card><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold">SupCloud</h2><p className="text-sm text-gray-500">{t("fleetMetrics")}</p></div><div className="flex items-center gap-3">{pill(data.fleet.state)}<a className="text-sm font-medium text-brand-500 dark:text-brand-300" href="https://supcloud.alazab.com/monitoring" target="_blank" rel="noreferrer">{t("openConsole")}</a></div></div>
        {data.fleet.values?<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">{Object.entries(data.fleet.values).map(([key,n])=><div key={key} className="rounded-lg bg-gray-50 p-3 dark:bg-gray-800"><p className="text-xs text-gray-500">{t("metrics."+key)}</p><p className="text-2xl font-semibold">{n}</p></div>)}</div>:<p className="text-sm text-gray-500">{t("metricsUnavailable")}</p>}
      </Card>
      <Card><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold">{t("cloudProjects")}</h2><p className="text-sm text-gray-500">{t("cloudCount",{total:data.projects.projects.length,live:data.projects.liveCount})}</p></div>{pill(data.projects.state)}</div>
        <p className="text-sm text-gray-500">{t("snapshotNotice")}</p>
        <Input value={query} onChange={e=>setQuery(e.target.value)} placeholder={t("search")} aria-label={t("search")}/>
        <div className="overflow-x-auto"><Table><TableHeader><TableRow className="border-b border-gray-200 dark:border-gray-700">{["project","region","providerStatus","evidence","registryMatch"].map(key=><TableCell key={key} isHeader className="p-3 text-start text-xs text-gray-500">{t(key)}</TableCell>)}</TableRow></TableHeader>
          <TableBody>{projects.map(p=><TableRow key={p.id} className="border-b border-gray-100 dark:border-gray-800">
            <TableCell className="p-3"><a href={`https://supabase.com/dashboard/project/${p.id}`} target="_blank" rel="noreferrer" className="font-medium text-brand-500 dark:text-brand-300">{p.name}</a><p className="text-xs text-gray-500" dir="ltr">{p.id}</p></TableCell><TableCell className="p-3 text-sm">{p.region}</TableCell>
            <TableCell className="p-3 text-sm">{p.status}</TableCell><TableCell className="p-3 text-xs"><p>{t(p.source==="management_api"?"live":"observed")}</p><p className="text-gray-500">{fmt(p.observedAt)}</p></TableCell><TableCell className="p-3 text-sm">{t("match."+projectRegistryMatch(p,data.registry))}</TableCell>
          </TableRow>)}</TableBody></Table>{!projects.length&&<p className="p-3 text-sm text-gray-500">{t("noResults")}</p>}</div>
      </Card>
      <Card><h2 className="font-semibold">{t("hosts")}</h2><p className="text-sm text-gray-500">{t("hostsNotice")}</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{data.hosts.map(h=><article key={h.hostname} className="rounded-xl border border-gray-200 p-4 dark:border-gray-700">
          <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-medium" dir="ltr">{h.hostname}</h3><span className="text-xs text-gray-500">{t("match."+hostRegistryMatch(h,data.registry))}</span></div>
          <p className="mt-2 text-sm">{h.service}</p><p className="text-xs text-gray-500">{t("observed")} · {h.observedAt}</p>
          <a href={h.evidenceUrl} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm text-brand-500 dark:text-brand-300">{t("evidenceLink")}</a>
        </article>)}</div>
      </Card>
      <Card><h2 className="font-semibold">{t("registry")}</h2><p className="text-sm text-gray-500">{t("registryNotice")}</p>
        <div className="grid gap-3 sm:grid-cols-2">{data.registry.map(r=><section key={r.resource} className="rounded-xl border border-gray-200 p-4 dark:border-gray-700">
        <div className="flex items-center justify-between gap-2"><Link href={`/${r.resource}`} className="font-medium text-brand-500 dark:text-brand-300">{sidebar(r.resource)}</Link><span className="text-sm">{r.state==="available"?`${r.rows.length}${r.hasMore?"+":""}`:t("unavailable")}</span></div>
        {r.state==="available"&&<><p className="text-xs text-gray-500">{r.source}</p>{r.rows.length===0?<p className="mt-2 text-sm text-gray-500">{t("empty")}</p>:<ul className="mt-3 divide-y divide-gray-100 dark:divide-gray-800">{r.rows.map(x=><li key={x.id} className="py-2"><div className="flex flex-wrap items-center justify-between gap-2"><span className="text-sm font-medium">{x.name}</span><span className="text-xs text-gray-500">{x.status}</span></div>{(x.provider||x.region||x.hostname)&&<p className="text-xs text-gray-500">{[x.provider,x.region,x.hostname].filter(Boolean).join(" · ")}</p>}{x.systemId&&<p className="text-xs text-gray-500">{t("linkedSystem",{name:systems.find(y=>y.id===x.systemId)?.name??x.systemId})}</p>}{x.environmentId&&<p className="text-xs text-gray-500">{t("linkedEnvironment",{name:envs.find(y=>y.id===x.environmentId)?.name??x.environmentId})}</p>}</li>)}</ul>}{r.hasMore&&<p className="text-xs text-gray-500">{t("firstPage")}</p>}</>}
        </section>)}</div>
      </Card>
    </>}
  </div>;
}
