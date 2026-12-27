export const AUTH_ISSUER = "https://auth.alazab.com";
export const AUTH_AUDIENCE = "az-admin";
export const AUTH_PROJECT_URL = "https://bxuhcbfdoaflsgbxiqei.supabase.co";
export const MAX_SESSION_SECONDS = 900;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export type AdminIdentity = { id: string; email: string | null; name: string | null; roles: string[]; issuedAt: number; expiresAt: number; sessionId: string; owner: boolean };
export type Verification = { status: "valid"; identity: AdminIdentity } | { status: "invalid" | "forbidden" | "unavailable" };
function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}
export function isPortalToken(value: unknown): value is string {
  // A browser cookie has a size limit; reject an oversized credential before writing it.
  return typeof value === "string" && value.length <= 3500 && /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(value);
}
export function parseVerifiedResponse(payload: unknown, now = Math.floor(Date.now()/1000)): Verification {
  const root = record(payload);
  const data = record(root?.data);
  if (root?.ok !== true) return { status: "unavailable" };
  if (data?.valid !== true) return { status: "invalid" };
  const claims = record(data.claims);
  if (!claims || claims.iss !== AUTH_ISSUER || claims.aud !== AUTH_AUDIENCE || claims.app !== AUTH_AUDIENCE ||
      typeof claims.sub !== "string" || !uuid.test(claims.sub) ||
      typeof claims.jti !== "string" || !uuid.test(claims.jti) ||
      !Array.isArray(claims.roles) || !claims.roles.every((r): r is string => typeof r === "string") ||
      typeof claims.exp !== "number" || typeof claims.iat !== "number" || typeof claims.nbf !== "number" ||
      ![claims.exp, claims.iat, claims.nbf].every(Number.isSafeInteger) ||
      claims.exp <= now || claims.iat > now + 60 || claims.nbf > now + 60 || claims.nbf < claims.iat ||
      claims.exp <= claims.nbf || claims.exp - claims.iat > MAX_SESSION_SECONDS) return { status: "invalid" };
  const owner = claims.roles.includes("platform_owner");
  if (!owner && !claims.roles.includes("platform_admin")) return { status: "forbidden" };
  return { status: "valid", identity: {
    id: claims.sub, sessionId: claims.jti, email: typeof claims.email === "string" ? claims.email : null,
    name: typeof claims.name === "string" ? claims.name : null, roles: claims.roles,
    issuedAt: claims.iat, expiresAt: claims.exp, owner
  }};
}
export function canAccessSection(identity: AdminIdentity, section: string): boolean {
  return (identity.owner || identity.roles.includes("platform_admin")) && (section !== "secrets" || identity.owner);
}
export function centralLoginUrl() { return AUTH_ISSUER + "/auth/login?app=" + AUTH_AUDIENCE; }
export function validRequestOrigin(origin: string | null, configured: string): boolean {
  try { return origin !== null && origin === new URL(configured).origin; } catch { return false; }
}
export async function verifyPortalToken(token: unknown, key: string, transport: typeof fetch = fetch): Promise<Verification> {
  if (!isPortalToken(token)) return { status: "invalid" };
  if (!key || !key.startsWith("sb_publishable_")) return { status: "unavailable" };
  try {
    const response = await transport(AUTH_PROJECT_URL + "/functions/v1/portal-jwt/verify", {
      method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8000),
      headers: { "Content-Type": "application/json", apikey: key },
      body: JSON.stringify({ token, audience: AUTH_AUDIENCE })
    });
    if (!response.ok) return { status: "unavailable" };
    return parseVerifiedResponse(await response.json());
  } catch { return { status: "unavailable" }; }
}
