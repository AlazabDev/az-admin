# Phase 4 — Infrastructure (read-only operations)

Branch: dev. No production deployment, no database mutation, no service restarts, no control-plane writes. This extends Phase 3 without bypassing AZ-Auth.

## Verified sources (2026-12-27)

Supabase Management connector returned 9 projects across 7 linked accounts. The checked references are in `src/server/infrastructure/observed-projects.ts`. Provider-reported states: 6 ACTIVE_HEALTHY and 3 INACTIVE. INACTIVE projects were not resumed or modified. Project status is a provider inventory status, not a database query or application health proof.

The new collector was run against the actual endpoints at approximately 18:15 Africa/Cairo:

| Endpoint | HTTP | Collector interpretation |
| --- | --- | --- |
| SupCloud /healthz | 200 | healthy; version 6.0.0-alpha.2 and database=true |
| n8n /healthz/readiness | 200 | status=ok |
| Nextcloud /status.php | 200 | installed=true, maintenance=false, no DB upgrade; version 32.0.15 |
| Ollama /api/version | 401 | access required, not proof the model service is unhealthy |
| MCP Gateway / | 200 | HTTP reachable only; not an MCP protocol check |
| AZ-CCTV / | 503 | unavailable from this checker; root cause not established |

SupCloud source on AlazabDev/supcloud main (b03ca3e22df2aecfd7ad021221b3b69f2531312f), supcloud/web.py:
- /healthz checks its own DB, returns service, version, ok and database flags.
- /metrics accepts the dedicated metrics token over Bearer or X-Metrics-Token and exports five counters. The actual unauthenticated external request returned HTTP 403; no metric values were retrieved.
- /api/fleet, /api/accounts/health, /api/overview are guarded by SupCloud's own admin session; actual unauthenticated requests redirected to /login. AZ-Admin does not attempt to adopt or bypass that session, or scrape HTML. Native operations remain in SupCloud.

The currently hosted alazab-db was inspected read-only: 6 systems, 0 database entries, 0 environments; new phase-3 servers table is not deployed. The page reads those resources through the existing Phase 3 registry API only after AZ-Auth verification. It never substitutes a fake registry response.

Three hosts are supported by dated execution records on the ALAZAB knowledge portal (az-oci1, az-oci-2, alazab-server). Evidence URLs and dates are included in the page. The AZ-Secrets record on az-oci-2 describes a rollback, not a successful production deployment. These are documentary observations, not live compute-provider inventory, and do not establish complete fleet coverage.

## Implementation

- New protected /infrastructure section (26 admin sections total) with server-side read-only /api/infrastructure GET.
- Same verified roles as existing admin registry; no anonymous data access; POST not implemented. No request-supplied URL, command, redirect following, credential or arbitrary proxy.
- Fixed HTTPS health targets, timeouts, bounded response parsing, explicit failure and access-required states. HTTP 2xx on a general public page is labeled reachable, not healthy.
- Supabase Management API GET https://api.supabase.com/v1/projects, following the official list-projects contract. Use a server-only JSON array of up to 10 scoped tokens via AZ_INFRA_SUPABASE_ACCESS_TOKENS (prefer OAuth projects:read). Only the nine explicitly verified project references are selected; unrelated project metadata and credentials are discarded. To onboard additional references, extend the verified allowlist using actual provider evidence.
- The dated verified inventory remains visible when no token is configured, authorization fails or a known project is missing from the API response. Its source/date remain unchanged; live data is labeled separately.
- SupCloud /metrics is server-only with AZ_INFRA_SUPCLOUD_METRICS_TOKEN. The five exact integer counters are parsed; raw body and token are never returned. No credential in source or client bundle. Use dedicated metric access, not a dashboard password, drain token or secret copied into NEXT_PUBLIC_*.
- External collectors cache a single in-flight result for 30 seconds to limit repeat requests; every actual health/project check includes its observation timestamp. Registry data is fetched per authorized session.
- Central registry links: project ref matches exact databases.code; hosts match exact hostname/name only; duplicate/partial/unavailable source are explicit. Existing system/environment FK relations shown; first 100 rows per resource, link to registry for more. No auto-insertion, change of lifecycle, deletion or destructive actions.
- Arabic/English UI; open native SupCloud console and hosted project dashboards as needed.

## Verification and remaining acceptance

Eight adapter contract tests cover fixed GET-only URLs, redirect, HTTP failure, protected endpoints, invalid JSON, timeout, optional/missing credentials, allowlisted projects/metrics, partial refresh, registry identity matching and duplicate detection. Real live checks above were run from the development executor. Local Lint, TypeScript, production build and HTTP smoke passed. CI adds this suite alongside existing auth, registry, lint, typecheck, build, HTTP smoke and PostgreSQL checks.

The runtime integration still needs approved deployment of Phase 3 registry backend and Phase 4 app, real MFA-authenticated session, and server-side scoped Management API and SupCloud metrics credentials. The linked ChatGPT connectors used during implementation do not provide their credentials to the deployed app. A complete current VM inventory requires an approved compute provider inventory source or verified host export. No operational completion claimed until these checks pass.
