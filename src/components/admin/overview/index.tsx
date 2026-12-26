import type { AdminIdentity } from "@/features/auth/contract";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Link } from "@/i18n/navigation";
import { BoxIcon, UsersIcon, DatabaseIcon, SystemIcon, BrainIcon, PluginIcon } from "@/icons";
import { getTranslations } from "next-intl/server";

const metrics = [
  { key: "applications", Icon: BoxIcon },
  { key: "users", Icon: UsersIcon },
  { key: "servers", Icon: SystemIcon },
  { key: "databases", Icon: DatabaseIcon },
  { key: "agents", Icon: BrainIcon },
  { key: "integrations", Icon: PluginIcon },
] as const;
const services = ["az-auth", "az-db", "mcp", "secrets", "supcloud", "foundry"] as const;

export default async function AdminOverview({ identity }: { identity: AdminIdentity }) {
  const t = await getTranslations("admin");
  const sidebar = await getTranslations("sidebar.items");
  const auth = await getTranslations("auth");
  return (
    <div className="space-y-6">
      <header className="rounded-2xl bg-alazab-navy p-6 text-white md:p-8">
        <div className="mb-4 h-1 w-14 rounded-full bg-alazab-gold" />
        <h1 className="text-2xl font-semibold md:text-3xl">{t("overview")}</h1>
        <p className="mt-2 text-sm text-white/80">{identity.name || identity.email || auth("administrator")}</p>
      </header>
      <div role="status" className="rounded-xl border-s-4 border-alazab-gold bg-white p-4 text-sm text-gray-700 dark:bg-gray-800 dark:text-gray-200">
        <p className="font-semibold">{t("identityConnected")}</p><p className="mt-1">{t("otherServicesPending")}</p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-3">
        {metrics.map(({ key, Icon }) => (
          <Link key={key} href={`/${key}`} className="rounded-xl focus-visible:ring-2 focus-visible:ring-alazab-gold">
            <Card className="h-full gap-3 transition-shadow hover:shadow-theme-md">
              <div className="flex items-center gap-3"><span className="rounded-lg bg-brand-50 p-2.5 text-alazab-navy dark:bg-white/10 dark:text-white"><Icon className="size-6" /></span><span className="font-medium text-gray-700 dark:text-gray-200">{sidebar(key)}</span></div>
              <span className="text-3xl font-semibold text-gray-900 dark:text-white">—</span>
              <span className="text-sm text-alazab-muted dark:text-gray-400">{t("noData")}</span>
            </Card>
          </Link>
        ))}
      </div>
      <Card><CardHeader><CardTitle>{t("serviceHealth")}</CardTitle></CardHeader>
        <ul className="divide-y divide-gray-100 dark:divide-gray-800">
          {services.map((service) => <li key={service} className="flex items-center justify-between gap-4 py-3"><span className="font-medium text-gray-800 dark:text-gray-200">{t(`services.${service}`)}</span><span className="rounded-full bg-alazab-surface px-3 py-1 text-xs text-alazab-muted dark:bg-gray-800 dark:text-gray-300">{service === "az-auth" ? t("verified") : t("notChecked")}</span></li>)}
        </ul>
      </Card>
    </div>
  );
}
