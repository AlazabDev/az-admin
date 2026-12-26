# Phase 1 — AZ-Admin foundation

Base commit: `2f923db0d751247766164cdd4ed94261b2b900e0` (dev).

Scope: approved visual tokens, existing ALAZAB assets, locale support, central navigation, overview and explicit unconnected section states, development-only lab, environment template, CI checks. No new dependencies, no production deploy, no schema changes. Actual auth/operations are Phase 2+; the foundation is not a secured admin panel.

Verification: check the dev CI run; test Arabic/English direction, navigation, no fake user or notification, no demo route in production, and no functional credential form before central auth is connected.
