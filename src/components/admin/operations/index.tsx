import {getLocale,getTranslations} from "next-intl/server";
import {Card} from "@/components/ui/card";
import {Link} from "@/i18n/navigation";
import {registryRequest} from "@/server/registry/client";
import type {OperationsData,OperationsSection,InventoryRow} from "@/features/operations/contract";
const field=(r:InventoryRow,key:string)=>typeof r[key]==="string"?r[key]:null;
export default async function OperationsSectionView({section}:{section:OperationsSection}){
 const t=await getTranslations("operations"),locale=await getLocale();
 const result=await registryRequest({resource:"operations-center",action:"list",section});
 const data=result.status===200?result.data as OperationsData:null;
 const fmt=(v:string|null)=>v&&Number.isFinite(Date.parse(v))?new Intl.DateTimeFormat(locale==="ar"?"ar-EG":"en-GB",{dateStyle:"medium",timeStyle:"short",timeZone:"Africa/Cairo"}).format(new Date(v)):"—";
 const status=(v:unknown)=>v===true?t("active"):v===false?t("inactive"):t("unknown");
 const groups=new Map<string,InventoryRow[]>();
 if(section==="organizations")for(const row of data?.rows??[]){const k=field(row,"company_id")??"";groups.set(k,[...(groups.get(k)??[]),row]);}
 return <div className="space-y-5">
   <Card><p className="text-sm text-gray-600 dark:text-gray-300">{t(section+"Intro")}</p>{data&&<p className="text-xs text-gray-500 dark:text-gray-400">{data.source} · {fmt(data.checkedAt)}{data.hasMore?" · "+t("partial"):""}</p>}{!data?.available&&<p role="alert" className="text-red-600 dark:text-red-400">{t("unavailable")}</p>}</Card>
   {data?.available&&section==="organizations"&&[...groups].map(([key,rows])=><Card key={key||"unlinked"}><h2 className="font-semibold">{key?t("companyReference"):t("unlinked")}</h2>{key&&<p className="break-all text-xs text-gray-500 dark:text-gray-400">{key}</p>}{rows.map(r=><div key={String(r.id)} className="border-t border-gray-200 pt-2 dark:border-gray-800">{field(r,"name")??"—"}</div>)}</Card>)}
   {data?.available&&section==="domains"&&data.rows.map(r=><Card key={String(r.id)}><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="break-all font-semibold">{field(r,"hostname")??t("unknown")}</h2><span className="text-xs text-gray-500 dark:text-gray-400">{status(r.is_active)}</span></div><p className="text-sm">{field(r,locale==="ar"?"name_ar":"name_en")??field(r,"slug")??"—"}</p><Link href="/applications" className="text-sm text-brand-500 dark:text-brand-300">{t("applications")}</Link></Card>)}
   {section==="storage"&&data&&<Card><p className="text-sm text-gray-500 dark:text-gray-400">{t("registeredObjects")} · {data.objects?.source}</p><p className="text-2xl font-semibold">{data.objects?.count??"—"}</p></Card>}
   {data?.available&&section==="storage"&&data.rows.map(r=><Card key={String(r.id)}><div className="flex flex-wrap justify-between gap-2"><h2 className="font-semibold">{field(r,"label")??"—"}</h2><span className="text-xs">{status(r.is_active)}</span></div><p className="text-sm">{field(r,"provider")??"—"} · {field(r,"region")??"—"}</p><p className="text-xs text-gray-500 dark:text-gray-400">{fmt(field(r,"updated_at"))}</p></Card>)}
   {data?.available&&section==="settings"&&data.rows.map(r=><Card key={String(r.id)}><h2 className="font-semibold">{field(r,"slug")??"—"}</h2><p>{t("appStatus")}: {status(r.is_active)}</p><p className="break-all text-sm">{t("baseUrl")}: {field(r,"base_url")??"—"}</p><p className="break-all text-sm">{t("callback")}: {field(r,"redirect_url")??"—"}</p></Card>)}
   {data?.available&&!data.rows.length&&<Card><p className="text-gray-500 dark:text-gray-400">{t("empty")}</p></Card>}
   {section==="settings"&&<Card><div className="flex flex-wrap gap-4 text-sm"><Link className="text-brand-500 dark:text-brand-300" href="/sessions">{t("sessions")}</Link><Link className="text-brand-500 dark:text-brand-300" href="/monitoring">{t("monitoring")}</Link>{data?.owner&&<Link className="text-brand-500 dark:text-brand-300" href="/secrets">{t("secrets")}</Link>}</div></Card>}
 </div>;
}
