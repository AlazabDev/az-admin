import { NextResponse } from "next/server";
import { cookieSettings, getAdminSession, isSameOrigin, verify } from "@/server/auth/session";
const headers = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" };
function error(code: string, status: number) {
  return NextResponse.json({ ok: false, error: code }, { status, headers });
}
export async function GET() {
  const result = await getAdminSession();
  if (result.status !== "valid") return error(result.status, result.status === "forbidden" ? 403 : result.status === "unavailable" ? 503 : 401);
  return NextResponse.json({ ok: true, identity: result.identity }, { headers });
}
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return error("origin", 403);
  if (!request.headers.get("content-type")?.startsWith("application/json")) return error("invalid", 415);
  if (Number(request.headers.get("content-length") || 0) > 8192) return error("invalid", 413);
  let body: { token?: unknown; confirm?: unknown };
  try {
    const text = await request.text();
    if (text.length > 8192) return error("invalid", 413);
    body = JSON.parse(text);
    if (!body || typeof body !== "object") return error("invalid", 400);
  } catch { return error("invalid", 400); }
  const result = await verify(body.token);
  if (result.status !== "valid") return error(result.status, result.status === "forbidden" ? 403 : result.status === "unavailable" ? 503 : 401);
  const response = NextResponse.json({ ok: true, identity: result.identity }, { headers });
  // The handoff is first verified for display, then accepted by an explicit user action.
  if (body.confirm === true && typeof body.token === "string") {
    const { name, options } = cookieSettings();
    response.cookies.set(name, body.token, { ...options, maxAge: Math.max(0, result.identity.expiresAt - Math.floor(Date.now() / 1000)) });
  }
  return response;
}
