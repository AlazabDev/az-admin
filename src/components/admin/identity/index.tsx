import { Card } from "@/components/ui/card";
import type { AdminIdentity } from "@/features/auth/contract";
import { getTranslations } from "next-intl/server";
import { AUTH_ISSUER } from "@/features/auth/contract";
export default async function IdentitySection({ identity, section, locale }: { identity: AdminIdentity; section: string; locale: string }) {
  const t = await getTranslations("auth");
  const format = (seconds: number) => new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Cairo" }).format(new Date(seconds * 1000));
  return <div className="space-y-4"><Card>
    <h2 className="font-semibold text-gray-900 dark:text-white">{t("currentIdentity")}</h2>
    <dl className="grid gap-4 sm:grid-cols-2">
      <div><dt className="text-sm text-gray-500">{t("email")}</dt><dd className="break-all">{identity.email || "—"}</dd></div>
      <div><dt className="text-sm text-gray-500">{t("userId")}</dt><dd className="break-all">{identity.id}</dd></div>
      <div><dt className="text-sm text-gray-500">{t("roles")}</dt><dd className="flex flex-wrap gap-2">{identity.roles.map(role => <span key={role} className="rounded bg-alazab-surface px-2 py-1 text-sm text-gray-800 dark:bg-gray-800 dark:text-gray-200">{role}</span>)}</dd></div>
      <div><dt className="text-sm text-gray-500">{t("assurance")}</dt><dd>{t("mfaVerified")}</dd></div>
      {section === "sessions" && <><div><dt className="text-sm text-gray-500">{t("issued")}</dt><dd>{format(identity.issuedAt)}</dd></div><div><dt className="text-sm text-gray-500">{t("expires")}</dt><dd>{format(identity.expiresAt)}</dd></div><div><dt className="text-sm text-gray-500">{t("sessionId")}</dt><dd className="break-all">{identity.sessionId}</dd></div></>}
      {section === "permissions" && <div><dt className="text-sm text-gray-500">{t("ownerAccess")}</dt><dd>{identity.owner ? t("allowed") : t("denied")}</dd></div>}
    </dl>
  </Card><Card><p className="text-sm text-gray-600 dark:text-gray-300">{t("centralManagement")}</p>
    <div className="flex flex-wrap items-center gap-3">
    <a href={AUTH_ISSUER + (section === "sessions" ? "/auth/security" : "/admin/users")} className="rounded-lg bg-alazab-navy px-4 py-2.5 text-sm font-medium text-white">{t("manageCentral")}</a>
    {section === "sessions" && <a href={AUTH_ISSUER + "/admin/tokens"} className="rounded-lg border border-gray-200 px-4 py-2.5 text-sm font-medium dark:border-gray-700">{t("manageTokens")}</a>}
    {section === "sessions" && <form action="/api/auth/logout" method="post"><button className="rounded-lg border border-gray-200 px-4 py-2.5 text-sm font-medium dark:border-gray-700" type="submit">{t("logout")}</button></form>}
    </div>
  </Card></div>;
}
