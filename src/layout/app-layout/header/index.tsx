"use client";

import { useEffect } from "react";
import type { AdminIdentity } from "@/features/auth/contract";
import { Button } from "@/components/ui/button";
import { useSidebar } from "@/components/ui/sidebar";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { MenuTwoIcon } from "@/icons";
import ThemeToggleButton from "@/layout/header/theme-toggler";
import { useLocale, useTranslations } from "next-intl";
import Image from "next/image";

export default function AppHeader({ identity }: { identity: AdminIdentity }) {
  const t = useTranslations("admin");
  const header = useTranslations("header");
  const auth = useTranslations("auth");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const { toggleSidebar } = useSidebar();
  useEffect(() => {
    const delay = Math.max(0, identity.expiresAt * 1000 - Date.now());
    const timer = setTimeout(() => window.location.replace("/signin?reason=required"), delay);
    return () => clearTimeout(timer);
  }, [identity.expiresAt]);
  return (
    <header className="sticky top-0 z-50 flex min-h-16 items-center justify-between gap-3 border-b border-gray-200 bg-white px-3 py-3 md:px-6 dark:border-gray-800 dark:bg-gray-900">
      <div className="flex min-w-0 items-center gap-3">
        <Button variant="outline" size="icon" onClick={toggleSidebar} aria-label={header("toggleSidebar")}>
          <MenuTwoIcon className="size-5 rtl:-scale-x-100" />
        </Button>
        <Link href="/" className="flex min-w-0 items-center gap-2">
          <Image src="/images/logo/logo.svg" alt="ALAZAB" width={32} height={32} className="rounded bg-white xl:hidden" />
          <span className="truncate font-semibold text-alazab-navy dark:text-white">{t("product")}</span>
        </Link>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <label className="sr-only" htmlFor="admin-locale">{t("selectLanguage")}</label>
        <select id="admin-locale" value={locale} onChange={(event) => router.replace(pathname, { locale: event.target.value as Locale })} className="rounded-lg border border-gray-200 bg-white px-2 py-2 text-sm text-gray-700 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200">
          <option value="ar">العربية</option><option value="en">English</option>
        </select>
        <ThemeToggleButton />
        <span className="hidden max-w-40 truncate text-sm text-gray-600 md:block dark:text-gray-300">{identity.name || identity.email || auth("administrator")}</span>
        <form action="/api/auth/logout" method="post"><Button type="submit" variant="outline" size="sm">{auth("logout")}</Button></form>
        <a href="https://profile.alazab.com" className="hidden rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium text-alazab-navy sm:inline-flex dark:border-gray-700 dark:text-white">{t("openProfile")}</a>
      </div>
    </header>
  );
}
