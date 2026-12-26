# Phase 3 — Central registry

Development branch: dev. Existing central database: alazab-db (bxuhcbfdoaflsgbxiqei).
Read-only inspection on 2026-12-26 verified:

| UI | Real source | Records at inspection |
| --- | --- | --- |
| Applications | public.sso_apps | 10 |
| Projects (business portfolio) | public.projects | 7 |
| Services / systems | public.systems | 6 |
| Environments | public.environments | 0 |
| Databases | public.databases | 0 |
| Data sources | public.data_sources | 0 |
| Servers | public.az_admin_servers (new additive migration) | not yet deployed |

The existing request_server table contains 16 keepalive/ping/test rows, **not** an inventory. It is not repurposed. No guessed host, database, project, or service records were inserted. Six existing systems are AzBIM, ERPNext, Foundry AI, Seafile, UberFix and WhatsApp Bot. The projects table is the existing business portfolio, not a new software-project database.

## Architecture
- Seven protected registry pages, Arabic/English, record details, current-page search and status filter, paginated read (100/page), record registration and editing.
- New navigation entries for environments and data sources (25 sections total).
- No deletion endpoint. Existing systems, projects, environments, databases, and data sources are reused. Existing status and health are recorded values, not live health checks; health is not editable here.
- Both platform_admin and platform_owner can manage ordinary registry records. Portfolio project edits/registration require platform_owner; new portfolio records are forced to unpublished drafts. SSO app mutation is delegated to the existing AZ-Auth /admin/apps, not a second configuration surface.
- Each call passes the protected Next.js session, same-origin POST check and Edge Function's independent live Portal JWT verification (fixed audience az-admin, current roles and revocation, expiry). Supabase service role remains within the isolated Edge runtime; it is never in Next.js or the browser.
- Reads have explicit table and field allowlists; write RPC uses an allowlist, invoker rights and service_role-only EXECUTE. It validates optimistic version, names, FK links, matching environment/system, and preserves defaults. Existing environment parent cannot be reassigned by this API. Server links may reference system, environment, SSO app and business project. No health probing or service control yet.
- The new server table requires a named provider and provenance reference. RLS enabled; no anon/authenticated access. New server name unique irrespective of case. Shared tables use duplicate checks serialized per table for this API; legacy external writers remain untouched. Existing project slug uniqueness remains in the database.
- No live schema/service modification was performed: phase 8 controls production deployment, and no central Supabase development branch exists. New source remains transparently unavailable until approved backend deployment; identity SSO is still inactive from phase 2.

## Verification
- Live read-only SQL inspected columns/types, defaults, foreign keys, policies and counts in existing alazab-db.
- Local: 25-section foundation check, 8 auth tests, 9 registry API contract tests, lint/typecheck, production build and protected-route HTTP smoke tests passed.
- SQL: the exact migration ran on a disposable PostgreSQL-compatible PGlite fixture matching inspected schema types; assertions tested creation, defaults, relationships, duplicate and stale-write rejection, protected columns, service-role grants, unpublished projects and rollback. CI also defines a PostgreSQL 16 service job with the committed fixture and assertions.
- The fixtures are tests only. No test rows were added to the hosted DB.
- Remaining operational acceptance: on an approved target apply the additive migration, deploy az-admin-registry (trusts its own portal verification, verify_jwt=false), validate service-role permissions, verify live reads and a permitted write with an authorized MFA session, then close the remaining roadmap checkbox. Do not apply the test fixture to alazab-db; do not activate SSO before deployed callback verification.
