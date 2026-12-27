import { useTranslations } from "next-intl";

export default function UserDropdown() {
  const t = useTranslations("admin");
  return <a href="https://profile.alazab.com" className="text-sm font-medium text-brand-500 dark:text-brand-300">{t("openProfile")}</a>;
}
