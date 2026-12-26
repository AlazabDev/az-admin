"use client";
import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { centralLoginUrl, type AdminIdentity } from "@/features/auth/contract";
type Reason = "required" | "invalid" | "forbidden" | "unavailable" | "signedout";
export default function CentralSignIn({ reason }: { reason?: string }) {
  const t = useTranslations("auth");
  const locale = useLocale();
  const router = useRouter();
  const token = useRef<string | null>(null);
  const [identity, setIdentity] = useState<AdminIdentity | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Reason | null>(() => ["required","invalid","forbidden","unavailable","signedout"].includes(reason || "") ? reason as Reason : null);
  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.slice(1));
    const incoming = params.get("portal_token") || token.current;
    if (window.location.hash) window.history.replaceState(null, "", window.location.pathname + window.location.search);
    if (!incoming) return;
    token.current = incoming;
    let cancelled = false;
    fetch("/api/auth/session", { method: "POST", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: incoming, confirm: false }) })
      .then(async response => {
        if (cancelled) return;
        if (!response.ok) { setError(response.status === 403 ? "forbidden" : response.status === 503 ? "unavailable" : "invalid"); token.current = null; return; }
        const data = await response.json();
        if (!cancelled) { setIdentity(data.identity); setError(null); }
      }).catch(() => { if (!cancelled) setError("unavailable"); });
    return () => { cancelled = true; };
  }, []);
  async function confirm() {
    if (!token.current || busy) return;
    setBusy(true);
    try {
      const response = await fetch("/api/auth/session", { method: "POST", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: token.current, confirm: true }) });
      if (!response.ok) { setError(response.status === 403 ? "forbidden" : response.status === 503 ? "unavailable" : "invalid"); setIdentity(null); token.current = null; return; }
      token.current = null;
      window.location.replace("/");
    } catch { setError("unavailable"); }
    finally { setBusy(false); }
  }
  return <div className="flex w-full flex-1 items-center justify-center p-6 lg:w-1/2">
    <div className="w-full max-w-md space-y-5">
      <div className="flex items-center justify-between gap-4"><Image src="/images/logo/logo.svg" alt="ALAZAB" width={64} height={64} className="rounded-lg bg-white p-1" /><label className="flex items-center gap-2 text-sm"><span className="sr-only">{t("language")}</span><select aria-label={t("language")} value={locale} disabled={!!identity} onChange={event => router.replace("/signin", { locale: event.target.value as Locale })} className="rounded-lg border border-gray-200 bg-white p-2 dark:border-gray-700 dark:bg-gray-900"><option value="ar">العربية</option><option value="en">English</option></select></label></div>
      <h1 className="text-3xl font-semibold text-alazab-navy dark:text-white">{t("title")}</h1>
      <p className="text-gray-600 dark:text-gray-300">{t("description")}</p>
      {error && <p role="status" className="rounded-lg bg-alazab-surface p-3 text-sm text-gray-700 dark:bg-gray-800 dark:text-gray-200">{t(error)}</p>}
      {identity ? <div className="space-y-4 rounded-xl border border-gray-200 p-4 dark:border-gray-700">
        <p className="text-sm text-gray-600 dark:text-gray-300">{t("confirmIdentity")}</p>
        <p className="break-all font-semibold">{identity.email || identity.id}</p>
        <Button type="button" disabled={busy} onClick={confirm} className="w-full">{busy ? t("checking") : t("continue")}</Button>
      </div> : null}
      <a href={centralLoginUrl()} className="inline-flex w-full items-center justify-center rounded-lg bg-alazab-navy px-4 py-3 font-semibold text-white hover:bg-brand-600">{t(identity ? "switchAccount" : "login")}</a>
      <p className="text-xs text-gray-500 dark:text-gray-400">{t("noRegistration")}</p>
    </div>
  </div>;
}
