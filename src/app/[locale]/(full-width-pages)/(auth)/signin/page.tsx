import AuthPending from "@/components/admin/auth-pending";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Central authentication" };

export default function AuthPage() { return <AuthPending />; }
