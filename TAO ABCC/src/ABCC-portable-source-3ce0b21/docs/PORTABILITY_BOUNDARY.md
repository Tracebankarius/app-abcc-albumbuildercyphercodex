# ABCC Portability Boundary

ABCC is being prepared for owner-controlled hosting. The repository currently contains both portable product code and a small set of managed-development bridge files. They are deliberately separated so a reviewer can see what must change during independent migration.

| Area | Current state | Independent destination |
|---|---|---|
| `vite.config.ts` | Managed development config containing runtime/debug integration and managed host allow-lists. | Use `vite.config.portable.ts` and `pnpm build:portable` for the portable client build. |
| `server/_core/*` | Framework glue, including the current development OAuth/context path. | Replace with ABCC-owned email + four-digit PIN authentication, email reset, and standard Express configuration. |
| `server/_core/env.ts` | Reads the current environment and ABCC payment configuration. | Move the named ABCC values to the new host’s secret manager; do not copy development platform values. |
| `.project-config.json` and `.manus-logs/` | Local managed-project metadata and logs. They are ignored/untracked and must not be transferred. | Exclude from the independent repository and hosting build. |
| File storage | `server/mediaStorage.ts` is a bounded, owner-only adapter over the current managed storage helper; it accepts supported media types up to 20 MB and returns URLs stored in drafts. | Replace its `storagePut` call with owner-controlled S3, R2, Backblaze, or self-hosted object storage; keep only object keys/URLs in the database. |
| Portable release archive | Owner-authorized ZIP export generates `index.html`, immutable `manifest.json`, and `README.txt`; it copies only eligible media served from explicitly trusted HTTPS origins, within a 20 MB per-file and 100 MB per-package limit. | Set `PUBLIC_APP_ORIGIN` and, where media lives on a separate owner-controlled hostname, set `ABCC_EXPORT_MEDIA_ORIGINS`. Do not use the exporter as a generic URL downloader. |
| Social preview cards | Published release routes generate manifest-based Open Graph and X metadata for social crawlers. | Set `PUBLIC_APP_ORIGIN` to the owner-controlled canonical HTTPS origin so preview URLs and images are stable. |

## Portable Baseline

The portable client build is validated with:

```bash
pnpm build:portable
```

The resulting `dist-portable/public` directory is a static frontend build. It is not the complete independent application by itself: independent authentication, server deployment, storage, transactional email, database backups, and live Stripe configuration are still owner-controlled migration work.

## Handoff Rule

When sharing the repository with GitHub, Grok, or another developer, treat `vite.config.portable.ts`, `README.md`, `docs/INDEPENDENT_CONFIGURATION_TEMPLATE.md`, and `GROK_IMPLEMENTATION_HANDOVER.md` as the independent-development entry points. Do not treat managed runtime values or local logs as portable production assets.
