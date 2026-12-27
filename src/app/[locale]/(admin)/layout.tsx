import AdminShell from "@/components/admin/shell";
import { requireAdmin } from "@/server/auth/session";
export default async function AdminLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const identity = await requireAdmin(locale);
  return <AdminShell identity={identity}>{children}</AdminShell>;
}
