// Single source of truth for the Phase 1 route allowlist.
export const adminSections = [
  "users",
  "organizations",
  "roles",
  "permissions",
  "sessions",
  "applications",
  "projects",
  "infrastructure",
  "servers",
  "services",
  "databases",
  "environments",
  "data-sources",
  "domains",
  "storage",
  "integrations",
  "api-gateway",
  "mcp",
  "webhooks",
  "agents",
  "models",
  "secrets",
  "monitoring",
  "notifications",
  "audit-logs",
  "settings"
] as const;

export type AdminSection = (typeof adminSections)[number];

export function isAdminSection(value: string): value is AdminSection {
  return adminSections.some((section) => section === value);
}
