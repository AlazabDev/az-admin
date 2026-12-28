# Phase 06 — AI center (dev only)

## Verified inventory, 2026-12-28 Africa/Cairo

Read-only central DB inspection: public.azabot_agents has seven returned records registered active (Azabot, maintenance, payments, finance, project, BIM, production), all with recorded azure-openai provider and gpt-4.1 deployment. public.ai_settings has one production configuration row, provider azure, enabled, last connection status unknown, last check null. Its model references include gpt-5.5, gpt-5.1, DeepSeek-V4-Pro, gpt-5.6-luna, text-embedding-3-small and two Azure Speech references. These are configured references, not verified deployments; Azure access is not assumed after the sponsorship exit. No prompts, credentials, raw endpoints or secret names were selected.

The ElevenLabs connector independently listed four non-archived agents: Primary (AzAuth), Art (AzabArt-Bot), uberfix-bot (UberFix-Bot, AzAgent). This is evidence of inventory access at the connector, not runtime Edge credentials or agent conversation health. No agent invocation or credit spend.

Ollama GET /api/version and /api/tags at ollama.alazab.com returned 401 without credentials. Current installed models cannot be verified from this environment. No inference request was sent. No historical model names are presented as live.

## Implementation

- Existing /agents and /models routes and protected /api/ai; same AZ-Auth session and verified Edge JWT as other sections. Arabic/English, source states, timestamps, search/filter and administrative assignments. No new navigation items needed.
- Reuse central azabot_agents/ai_settings, with explicit selected and projected fields. Provider adapters use fixed HTTPS GET endpoints only: three separately configured ElevenLabs workspace slots and Ollama /api/tags. Strict response shape, capped 2 MiB, 7-second timeout, no redirects, 30-second per-handler cache, first 100 per source and explicit partial state. No prompts, voice settings, access info, keys or provider response bodies returned. No direct agent/model execution or creation/deletion. Azure configuration is displayed separately from authenticated live inventories.
- The four new runtime secret references are documented in .env.example, for Edge only. Account labels reflect configured slots; runtime credentials must be matched to the intended workspace by the operator. No phase-five key is assumed to belong to any account. Ollama accepts base64 Basic auth for its fixed host, subject to deployment confirmation of authentication configuration.
- Additive az_admin_ai_agent_links stores only administrative links to existing application, system, environment and project, and an observed model reference. Owner-only writes, source and model membership checked against returned inventory, FK and environment/system consistency, optimistic concurrency; anon/authenticated cannot read/write directly. Model link is a registry assignment, not a change to the model used by a live agent. Existing agents/settings untouched. No fake seed data.
- No database migration or external provider setting applied to production. Azure/Foundry live management API and usage/cost metrics not implemented; Azure registration is not proof of current access. No automatic health probe history/alerts in this phase; phase 07 covers monitoring. An unavailable registry backend returns an explicit unavailable state, not a demo snapshot.

## Validation

Eight AI adapter/authorization/assignment contracts passed locally, plus nine registry and nine integration tests. CI includes full lint, typecheck, build, HTTP unauthorized and cross-origin tests, and PostgreSQL isolated FK, conflict and privilege tests. Verify CI at final commit. Production acceptance requires approved migration, deployed registry Edge, matched scoped secret keys, actual authenticated catalog read, owner assignment and non-owner rejection, source completeness and separate Azure provider verification.
