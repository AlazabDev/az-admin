import CentralSignIn from "@/components/admin/sign-in";
import type { Metadata } from "next";
export const metadata: Metadata = { title: "Central authentication" };
export default async function AuthPage({ searchParams }: { searchParams: Promise<{ reason?: string }> }) {
  const { reason } = await searchParams;
  return <CentralSignIn reason={reason} />;
}
