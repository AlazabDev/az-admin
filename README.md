# AZ-Admin | ALAZAB

Central administration interface for `admin.alazab.com`.

## Development

Work only on `dev`. Install the existing locked dependencies with Node.js 22 or newer and npm:

```bash
npm ci
cp .env.example .env.local
npm run dev
npm run check:foundation
npm run lint
npm run typecheck
npm run build
```

## Foundation (Phase 1)

- Arabic (default) and English, RTL/LTR, theme toggle.
- ALAZAB brand: navy `#030957`, white `#FFFFFF`, light gray `#F3F4F6`, gray `#6B7280`, gold `#FFB900`.
- Administration navigation and 23 section routes; overview displays no fake metrics.
- Original template example pages live under `/lab/*` in local development only.
- AZ-Auth, registry, infrastructure and monitoring are not connected yet. Do not deploy this unauthenticated development preview as an operational admin panel.
- No database migrations, secrets or new packages are included.

## License

Based on TailAdmin Free Next.js (MIT); see [LICENSE](LICENSE). Original upstream attribution is retained.
