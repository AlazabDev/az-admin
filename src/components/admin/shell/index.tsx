"use client";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import AppHeader from "@/layout/app-layout/header";
import AppSidebar from "@/layout/app-layout/sidebar";
import type { AdminIdentity } from "@/features/auth/contract";
export default function AdminShell({ identity, children }: { identity: AdminIdentity; children: React.ReactNode }) {
  return <SidebarProvider><AppSidebar owner={identity.owner} /><SidebarInset><AppHeader identity={identity} /><main className="p-4 mx-auto w-full max-w-(--breakpoint-2xl) md:p-6">{children}</main></SidebarInset></SidebarProvider>;
}
