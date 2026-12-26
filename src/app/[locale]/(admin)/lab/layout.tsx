import { requireAdmin } from "@/server/auth/session";
import { notFound } from "next/navigation";

// Preserve the original template examples for local development only.
export default async function LabLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  if (process.env.NODE_ENV !== "development") notFound();
  await requireAdmin((await params).locale);
  return children;
}
