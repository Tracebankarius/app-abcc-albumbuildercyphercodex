# ABCC Portable Source Bundle

**Album Builder Cypher Codex (ABCC)** source package.

- **Checkpoint:** `3ce0b21`
- **Package type:** source-only archive
- **Included:** application source, tests, migrations, configuration, scripts, and project documentation.
- **Excluded:** Git history, dependencies (`node_modules`), generated build assets, local logs, runtime metadata, environment files, database files, and credentials.

## Start locally

1. Install Node.js 22+ and pnpm 10+.
2. Copy values from `docs/INDEPENDENT_CONFIGURATION_TEMPLATE.md` into your deployment platform's secret manager or a local untracked `.env` file. Never commit those values.
3. Run:

```bash
pnpm install
pnpm test
pnpm check
pnpm build:portable
pnpm dev
```

## Key reading

- `README.md` — project overview and local commands.
- `GROK_IMPLEMENTATION_HANDOVER.md` — protected decisions and ordered next work.
- `docs/PORTABILITY_BOUNDARY.md` — path from the current managed development environment to owner-controlled hosting.
- `docs/INDEPENDENT_CONFIGURATION_TEMPLATE.md` — secret-free configuration names.
- `docs/ABCC_IMPLEMENTATION_HANDOVER.md` — single-document code and documentation handover for AI review.

## Current repair included

The sign-in navigation repair in this checkpoint sends completed OAuth sign-ins to `/library`; signed-in landing actions open the library or plan screen rather than starting another sign-in.
