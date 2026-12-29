import OperationsSectionView from "@/components/admin/operations";
import {isOperationsSection} from "@/features/operations/contract";
import MonitoringCenter from "@/components/admin/monitoring";
import { isMonitoringSection } from "@/features/monitoring/contract";
import AICenter from "@/components/admin/ai";
import { isAISection } from "@/features/ai/contract";
import IntegrationCenter from "@/components/admin/integrations";
import { isIntegrationSection } from "@/features/integrations/contract";
import InfrastructureSection from "@/components/admin/infrastructure";
import RegistrySection from "@/components/admin/registry";
import { isRegistryResource } from "@/features/registry/contract";
import IdentitySection from "@/components/admin/identity";
import { requireAdmin } from "@/server/auth/session";
import { canAccessSection } from "@/features/auth/contract";
import { Card } from "@/components/ui/card";
import { isAdminSection } from "@/features/admin/sections";
import { Link } from "@/i18n/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";

export default async function SectionPage({ params }: { params: Promise<{ locale: string; section: string }> }) {
  const { locale, section } = await params;
  if (!isAdminSection(section)) notFound();
  setRequestLocale(locale);
  const identity = await requireAdmin(locale);
  const t = await getTranslations("admin");
  const auth = await getTranslations("auth");
  const sidebar = await getTranslations("sidebar.items");
  return (
    <div className="space-y-5">
      <Link href="/" className="text-sm font-medium text-brand-500 dark:text-brand-300">{t("returnHome")}</Link>
      <h1 className="text-2xl font-semibold text-gray-900 dark:text-white">{sidebar(section)}</h1>
      {!canAccessSection(identity, section) ? <Card><p>{auth("forbidden")}</p></Card> : ["users","roles","permissions","sessions"].includes(section) ? <IdentitySection identity={identity} section={section} locale={locale} /> : section === "infrastructure" ? <InfrastructureSection /> : isIntegrationSection(section) ? <IntegrationCenter section={section} /> : isAISection(section) ? <AICenter section={section} /> : isMonitoringSection(section) ? <MonitoringCenter section={section} /> : isRegistryResource(section) ? <RegistrySection key={section} resource={section} /> : isOperationsSection(section) ? <OperationsSectionView section={section}/> : <Card><span className="w-fit rounded-full bg-alazab-surface px-3 py-1 text-sm text-alazab-muted dark:bg-gray-800 dark:text-gray-300">{t("notConnected")}</span><p className="max-w-2xl text-gray-600 dark:text-gray-300">{t("sectionDescription")}</p></Card>}
    </div>
  );
}

