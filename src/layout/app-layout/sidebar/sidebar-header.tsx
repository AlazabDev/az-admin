"use client";

import { SidebarHeader } from "@/components/ui/sidebar";
import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import Image from "next/image";

export default function AppSidebarHeader({ showContent }: { showContent: boolean }) {
  const t = useTranslations("admin");
  return (
    <SidebarHeader className="px-4 pt-5 pb-6">
      <Link href="/" className="flex items-center gap-3" aria-label="ALAZAB Admin">
        <Image src="/images/logo/logo.svg" alt="ALAZAB" width={44} height={44} priority className="shrink-0 rounded-lg bg-white p-1" />
        {showContent && <div className="min-w-0"><div className="text-lg font-semibold text-alazab-navy dark:text-white">ALAZAB</div><div className="text-xs text-alazab-muted dark:text-gray-400">{t("product")}</div></div>}
      </Link>
    </SidebarHeader>
  );
}
