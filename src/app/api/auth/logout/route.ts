import { NextResponse } from "next/server";
import { appOrigin, cookieSettings, isSameOrigin } from "@/server/auth/session";
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ ok: false }, { status: 403 });
  const response = NextResponse.redirect(new URL("/signin?reason=signedout", appOrigin()), 303);
  const { name, options } = cookieSettings();
  response.cookies.set(name, "", { ...options, maxAge: 0 });
  response.headers.set("Cache-Control", "no-store");
  return response;
}
