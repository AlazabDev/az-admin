import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "@/i18n/navigation";
import { verifyPortalToken, type Verification, validRequestOrigin } from "@/features/auth/contract";
import type { Locale } from "@/i18n/routing";

export function appOrigin() {
  return process.env.AZ_ADMIN_ORIGIN || (process.env.NODE_ENV === "development" ? "http://localhost:3000" : "https://admin.alazab.com");
}
export function cookieSettings() {
  const origin = new URL(appOrigin());
  const local = origin.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname);
  if (origin.protocol !== "https:" && !local) throw new Error("AZ_ADMIN_ORIGIN must use HTTPS");
  return { name: local ? "az-admin-session" : "__Host-az-admin-session", options: { httpOnly: true, secure: !local, sameSite: "lax" as const, path: "/" } };
}
export function isSameOrigin(request: Request) {
  return validRequestOrigin(request.headers.get("origin"), appOrigin());
}
export function verify(token: unknown) {
  return verifyPortalToken(token, process.env.AZ_AUTH_PUBLISHABLE_KEY || "");
}
export const getAdminSession = cache(async (): Promise<Verification> => {
  const token = (await cookies()).get(cookieSettings().name)?.value;
  return token ? verify(token) : { status: "invalid" };
});
export async function requireAdmin(locale: string) {
  const result = await getAdminSession();
  if (result.status !== "valid") {
    const reason = result.status === "invalid" ? "required" : result.status;
    redirect({ href: "/signin?reason=" + reason, locale: locale as Locale });
    throw new Error("Unreachable authentication redirect");
  }
  return result.identity;
}
