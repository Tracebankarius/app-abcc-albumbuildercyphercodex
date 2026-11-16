# AABC Jewel-Case Experience Builder — Source Code

This is the current source for the **AABC Jewel-Case Experience Builder**.

It contains a hosted React Builder plus the listener-only HTML export generator. The Creator Studio builds a free-to-open case that can be used as an album, birthday card, invitation, programme, children’s story, bedtime story, or audiobook.

## Main source files

| File | Purpose |
|---|---|
| `client/src/pages/Home.tsx` | Main Builder interface, jewel-case opening, CD impact sound, visible disc, liner book, onboarding, presentation flow, Pass-the-Case sharing, and listener-only HTML export generator. |
| `client/src/index.css` | Visual system and responsive styling for the jewel case, disc, liner book, onboarding, and guided presentation. |
| `client/src/App.tsx` | Application shell and routing. |
| `package.json` | Project scripts and dependencies. |
| `ALBUM_SHARING_PLAN.md` | Product boundary and sharing architecture. |
| `todo.md` | Current implementation checklist. |

## Run locally

```bash
pnpm install
pnpm dev
