# AZ-Admin phase 2: central identity

AZ-Auth production source: `3f8aab55ecadc1034da8d7f3be3ec70605dfef2f`. Live Supabase project `bxuhcbfdoaflsgbxiqei` (alazab-db), portal-jwt v38. Issuance requires native AAL2. Verification checks signature, issuer, app audience, expiry, central token record, app status and current role equality.

- App slug: `az-admin`; base URL: `https://admin.alazab.com`; callback: `https://admin.alazab.com/signin`; roles: `platform_owner`, `platform_admin`. Not the default app.
- Portal sends `#portal_token`; callback removes the fragment and POSTs to verify. User confirms the verified account; second backend verification establishes a host-only HttpOnly session cookie. No native Supabase session or refresh token is transmitted.
- Every administrative page uses the server DAL; API session status also rechecks the verifier. Owner-only secrets section gated separately.
- Account/role changes and global session management use existing AZ-Auth pages. Local logout clears the AZ-Admin cookie; it does not revoke a central token or log out other apps. Central token revocation is at AZ-Auth tokens page.
- For local development set `AZ_ADMIN_ORIGIN=http://localhost:3000`. The production callback is not localhost; use unit tests or an approved separate staging audience/callback.
- Production configure `AZ_ADMIN_ORIGIN=https://admin.alazab.com` and project publishable key. No service role key or portal signing secret here.
- The portal v2 fragment contract is transitional, not OAuth PKCE. Confirmation prevents silent login using a received fragment.
- Live handoff requires the exact callback to serve this release and an active app record. Do not deploy dev without review.

## Verification
npm ci; npm run check:foundation; npm run test:auth; npm run lint; npm run typecheck; npm run build. After approved deployment, validate an administrator MFA handoff, expiry, revoked token and rejected ordinary user using authorized test accounts.

Registry row was inserted on 2026-12-26, with `is_active=false` and `is_default=false` pending actual deployment of the callback. Live health and invalid-token checks returned HTTP 200 and explicit rejection respectively. Do not activate until the callback is deployed and verified.

Reverse proxy: preserve `Host`, `X-Forwarded-Host`, and `X-Forwarded-Proto` so next-intl rewrites stay same-origin. For local smoke use `localhost`, not 127.0.0.1, to match Next's normalized host.

Local verification: frozen dependency install, foundation checks (23 routes), 8 authorization contract tests, lint (0 errors), TypeScript, production build, and HTTP smoke checks passed. Live health and malformed bearer rejection confirmed; a real user MFA sign-in requires the deployed callback and an authorized test account.
