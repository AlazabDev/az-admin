import AdminOverview from "@/components/admin/overview";
import { setRequestLocale } from "next-intl/server";

export default async function AdminHome({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <AdminOverview />;
}
