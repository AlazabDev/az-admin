export const integrationSections = ["integrations", "api-gateway", "mcp", "webhooks", "secrets"] as const;
export type IntegrationSection = typeof integrationSections[number];
export function isIntegrationSection(value: string): value is IntegrationSection {
  return integrationSections.some(section => section === value);
}
export type CheckState = "healthy" | "reachable" | "access_required" | "not_configured" | "unavailable" | "rate_limited" | "redirected" | "invalid_response";
export type IntegrationCheck = { id: string; name: string; url: string; section: IntegrationSection; state: CheckState; httpStatus: number | null; durationMs: number; checkedAt: string };
export type IntegrationSetting = { target_id: string; application_id: string | null; system_id: string | null; environment_id: string | null; project_id: string | null; owner_id: string | null; updated_at: string };
export type RegistryEntry = { id: string; project_id: string | null; type?: string; is_active: boolean; created_at: string };
export type WebhookEvent = { id: string; source: string; created_at: string };
export type WebhookLog = { id: number; response_status: number | null; processing_time_ms: number | null; received_at: string; processed_at: string | null };
export type IntegrationHistory = { target_id: string; state: CheckState; http_status: number | null; duration_ms: number; checked_at: string };
export type RelationOption = { id: string; name: string };
export type IntegrationInventory = { available: boolean; integrations: RegistryEntry[]; webhooks: RegistryEntry[]; logs: WebhookLog[]; events: WebhookEvent[]; settings: IntegrationSetting[]; history: IntegrationHistory[]; relations: Record<"application_id"|"system_id"|"environment_id"|"project_id",RelationOption[]>; hasMore: boolean };
export type IntegrationSnapshot = { checks: IntegrationCheck[]; inventory: IntegrationInventory; canManage: boolean; secretReferences: {target: string; reference: string; configured: boolean}[]; historySaved: boolean };
