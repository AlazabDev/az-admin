import { registryRequest } from "@/server/registry/client";
import type { OverviewData } from "@/features/operations/contract";
import {isStale,statusClass,type Snapshot} from "@/features/monitoring/contract";
import type { AdminIdentity } from "@/features/auth/contract";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Link } from "@/i18n/navigation";
import { BoxIcon, UsersIcon, DatabaseIcon, SystemIcon, BrainIcon, PluginIcon } from "@/icons";
import { getLocale,getTranslations } from "next-intl/server";

const metrics = [
  { key: "applications", Icon: BoxIcon },
  { key: "users", Icon: UsersIcon },
  { key: "servers", Icon: SystemIcon },
  { key: "databases", Icon: DatabaseIcon },
  { key: "agents", Icon: BrainIcon },
  { key: "integrations", Icon: PluginIcon },
] as const;

export default async function AdminOverview({ identity }: { identity: AdminIdentity }) {
  const t = await getTranslations("admin");
  const sidebar = await getTranslations("sidebar.items");
  const auth = await getTranslations("auth");
  const op=await getTranslations("operations"), monitor=await getTranslations("monitoringCenter"),locale=await getLocale();
  const [overviewResult,monitorResult]=await Promise.all([registryRequest({resource:"operations-center",action:"list",section:"overview"}),registryRequest({resource:"monitoring-center",action:"list"})]);
  const data=overviewResult.status===200?overviewResult.data as OverviewData:null;
  const monitoring=monitorResult.status===200?monitorResult.data as Snapshot:null;
  const format=(v:string)=>new Intl.DateTimeFormat(locale==="ar"?"ar-EG":"en-GB",{dateStyle:"medium",timeStyle:"short",timeZone:"Africa/Cairo"}).format(new Date(v));
  return (
    <div className="space-y-6">
      <header className="rounded-2xl bg-alazab-navy p-6 text-white md:p-8">
        <div className="mb-4 h-1 w-14 rounded-full bg-alazab-gold" />
        <h1 className="text-2xl font-semibold md:text-3xl">{t("overview")}</h1>
        <p className="mt-2 text-sm text-white/80">{identity.name || identity.email || auth("administrator")}</p>
      </header>
      <div role="status" className="rounded-xl border-s-4 border-alazab-gold bg-white p-4 text-sm text-gray-700 dark:bg-gray-800 dark:text-gray-200">
        <p className="font-semibold">{t("identityConnected")}</p><p className="mt-1">{data?op("snapshot")+": "+format(data.checkedAt):op("unavailable")}</p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-3">
        {metrics.map(({ key, Icon }) => (
          <Link key={key} href={`/${key}`} className="rounded-xl focus-visible:ring-2 focus-visible:ring-alazab-gold">
            <Card className="h-full gap-3 transition-shadow hover:shadow-theme-md">
              <div className="flex items-center gap-3"><span className="rounded-lg bg-brand-50 p-2.5 text-alazab-navy dark:bg-white/10 dark:text-white"><Icon className="size-6" /></span><span className="font-medium text-gray-700 dark:text-gray-200">{key==="users"?op("profiles"):sidebar(key)}</span></div>
              <span className="text-3xl font-semibold text-gray-900 dark:text-white">{data?.metrics[key]?.count??"—"}</span>
              <span className="text-sm text-alazab-muted dark:text-gray-400">{data?.metrics[key]?.count==null?op("unavailable"):data.metrics[key].source}</span>
            </Card>
          </Link>
        ))}
      </div>
      <Card><CardHeader><CardTitle>{t("serviceHealth")}</CardTitle></CardHeader>
        <Link href="/notifications" className="text-sm text-brand-500 dark:text-brand-300">{op("openIncidents")}: {data?.incidents.count??"—"}</Link>
        {!monitoring&&<p>{op("unavailable")}</p>}
        <ul className="divide-y divide-gray-100 dark:divide-gray-800">
          {monitoring?.services.map(service=>{const recent=service.available&&service.last&&!isStale(service.last.checked_at,monitoring.checkedAt);const state=recent&&service.last?service.last.state:"unknown";return <li key={service.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><span className="font-medium">{service.name}</span><span className="text-xs text-gray-500 dark:text-gray-400">{service.last?format(service.last.checked_at):op("unknown")}</span><span className={`rounded-full px-3 py-1 text-xs ${statusClass(state)}`}>{monitor.has("state."+state)?monitor("state."+state):monitor("state.unknown")}</span></li>;})}
        </ul>
        <Link href="/monitoring" className="text-sm text-brand-500 dark:text-brand-300">{op("monitoring")}</Link>
      </Card>
    </div>
  );
}
