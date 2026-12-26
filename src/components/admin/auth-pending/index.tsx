import { Link } from "@/i18n/navigation";
import { getTranslations } from "next-intl/server";

export default async function AuthPending() {
  const t = await getTranslations("admin");
  return <div className="flex w-full flex-1 items-center justify-center p-6 lg:w-1/2"><div className="max-w-md space-y-4"><h1 className="text-2xl font-semibold text-alazab-navy dark:text-white">{t("authTitle")}</h1><p className="text-gray-600 dark:text-gray-300">{t("authDescription")}</p><Link href="/" className="inline-block font-medium text-brand-500 dark:text-brand-300">{t("returnHome")}</Link></div></div>;
}
