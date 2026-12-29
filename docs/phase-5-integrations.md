# Phase 5 — Integration center (dev)

No production deployments, secret reads, external configuration changes or webhook delivery attempts were made.

## Actual sources inspected

2026-12-28 (Africa/Cairo), alazab-db project bxuhcbfdoaflsgbxiqei, read-only metadata/count queries:
- public.integrations: 5 records; whatsapp, openai, analytics and supabase active; email inactive.
- public.webhook_endpoints: 5 rows; URLs, events, signing secrets and config were not queried.
- public.webhook_events: 5 rows (3 whatsapp, 2 system); payloads/signatures were not queried.
- public.webhook_logs: 0 rows. No delivery success is inferred.
- public.app_secrets: 1 row; only count inspected, never the key or value.
- auth.users(id) exists for the central owner FK. Existing project/system/environment and SSO application tables are reused.

Direct checks from development executor (no credentials):
| Endpoint | Result |
| --- | --- |
| n8n.alazab.com/healthz/readiness | 200, status=ok |
| mcp.alazab.com/mcp | 401, including JSON-RPC initialize |
| wai.alazab.com/mcp | 503, including JSON-RPC initialize; root cause not established |
| env.alazab.com/api/status | timed out (8s); not proof of vault outage |
| api.elevenlabs.io/v1/user | 401 without key; authenticated access requires runtime key |

Earlier user reported 200 for their ELEV key on their own device; that key is not available to the deployed app. Existing ElevenLabs connector returned 4 agents across 3 accounts, not a test of the deployment key. No test or delivery consumed agent credits.

## Implementation

Existing five section routes /integrations, /api-gateway, /mcp, /webhooks, /secrets now use the integration center. Bilingual UI with the established visual identity. /api-gateway is a read-only API inventory and connection checker, not a routing/reverse-proxy configuration plane.
- Admin/owner read, owner-only links and secret-reference view, same-origin POST, independently verified Portal JWT in existing registry Edge function. No anonymous raw secret, config, webhook body, URL, signature or raw error exposure.
- Existing integration and webhook configuration remains untouched. New additive az_admin_integration_settings table stores only foreign-key references to app/system/environment/project/owner, with RLS, explicit service-role grants, environment/system validation, target existence validation and optimistic concurrency. No deletion API, no guessed links.
- Fixed connection targets, bounded responses, 8-second timeout, no external redirect following; MCP initialize negotiation only, never tools/call; no webhook delivery probes. Vendor response fields are discarded. API key and tokens only server-side. Infisical status is reachability, not access to its secrets or proof of secret-store health.
- The vault integration is deployment-time secret injection: AZ_INTEGRATION_ELEVENLABS_KEY, AZ_INTEGRATION_MCP_TOKEN and AZ_INTEGRATION_WAI_MCP_TOKEN. No values in browser, Git, requests to the UI API or logs. Configure least-privilege references in Infisical and inject into the registry Edge runtime (not Next.js). Direct vault machine identity, automated secret sync/rotation and live vault read are not implemented.
- Real webhook event/delivery metadata comes from the existing tables. The registry Edge runtime independently executes and writes connection observations to az_admin_integration_checks; only fixed target IDs, enum status, HTTP code, duration and timestamp persist. No browser-supplied status or secrets are written. Latest 100 are displayed, per-section 30-second cache. Public fallback probes when Edge is unavailable are explicitly not persisted. Retention scheduling and alerts are reserved for Phase 7. First 100 records per source, partial flag.
- No arbitrary destination input, secret field input or external enable/disable button. Owner can edit registry associations, not native provider configurations.

## Verification and acceptance

Local Node tests passed: 9 integration contracts and 9 previous registry contracts. CI runs both suites, existing checks, build, auth HTTP smoke, PostgreSQL isolated fixture and assertions. The connection targets were tested externally as shown above; not via a deployed MFA session.

The local executor does not have the full checkout, npm dependencies or Supabase CLI; SQL file follows the repository's timestamp convention and is to be tested by CI. Nothing applied to alazab-db. Do not apply the fixtures to production. Remaining: approved deployment of earlier registry backend plus additive integration migration, scoped vault runtime credentials, verify settings write with real owner session and non-owner denial, authenticated MCP handshakes/ElevenLabs, and review unavailable connections. Complete source-owner verification and verify durable probe history before declaring full operational acceptance.
