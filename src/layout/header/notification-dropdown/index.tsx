import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";

export default function NotificationDropdown() {
  const t = useTranslations("sidebar.items");
  return <Link href="/notifications" className="text-sm font-medium text-brand-500 dark:text-brand-300">{t("notifications")}</Link>;
}
