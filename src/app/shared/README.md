# Shared UI (`src/app/shared/`) — Bricks-ready contract

Components in this folder are built so they can move to `@voidbrain/bricks` (`F-010`) unchanged:

- **Inputs and outputs only:** communicate strictly through Angular signal `input()` / `model()` / `output()` and content projection.
- **Tokens only:** style with `var(--…)` tokens from `docs/STYLE-GUIDE.md` — no literal colours or app-shell layout assumptions.
- **No app dependencies:** do not import from `pages/`, `core/`, `data/` (storage/API), `maps/`, `server/`, `app.*`, `@angular/common/http` or `@angular/router` (enforced by ESLint `no-restricted-imports` in `eslint.config.mjs`).
- **Document every component:** add an entry under `## Components` in `docs/STYLE-GUIDE.md` in the same PR.
