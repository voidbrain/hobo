# Hobo style guide

How the product looks and talks, and how this repository's documents are written. Read it before changing UI (templates, component styles, global styles, user-facing text). The values live in code: CSS custom properties in [`src/styles.scss`](../src/styles.scss) (`:root`, with a dark set under `prefers-color-scheme: dark`). When this guide and the code disagree, the code is what ships: fix whichever is wrong and record the discrepancy in the backlog if it is not fixed in the same change.

Hobo is the owner's own trip planner: collect places, then build trips and compare routes. Calm and practical, like a paper map on a table: warm off-white ground, one teal accent for actions and the route line, everything else neutral. The map carries the colour; the UI stays out of its way. Shared components are written so they can move to 🧱 bricks (coordinator coordinator:F-012) unchanged: inputs and outputs only, tokens only, no app services.

## Documentation ownership

This guide governs the application UI and repository writing; [Backlog rules](BACKLOG-RULES.md) govern tracking. Backlog status/priority emoji are documentation cues, not app icons. README describes capabilities; AGENTS directs implementation. User instructions take precedence.

## Content and voice

- **Voice:** short, direct, addressed to the user. No "we", no exclamation marks, no emoji in the UI.
- **Sentence case** for buttons, labels and hints. Capitals come from a text style, never typed.
- **Say what happened, then what to do.** "Could not compute the route. Check the routing key in local config and try again." The start page: "Plan a trip"; "Collect places, build trips, compare routes."; then links with the numbers saved ("2 places", "1 trip"), and "Nothing here yet" only without data.
- Units and numbers: kilometres with one decimal (`12.4 km`); durations as `2 h 15 min`, `45 min` (`formatMinutes` in `src/app/core/time-spent.ts`); dates ISO in data, locale short form in the UI.

## Visual foundations

### Colour

| Token | Value (light / dark) | Use |
|---|---|---|
| `--color-bg` | `#f7f4ee / dark #12191c` | Page ground |
| `--color-surface` | `#ffffff / dark #1b2428` | Bars, cards, panels |
| `--color-text` | `#1f2a30 / dark #e8eef0` | Body text |
| `--color-muted` | `#5b6970 / dark #9aabb2` | Secondary text, hints |
| `--color-accent` | `#1d6f72 / dark #5bb8b5` | The one accent: links, primary actions, the route line |
| `--color-accent-contrast` | `#ffffff / dark #0c1416` | Text on an accent fill |
| `--color-border` | `#d9d3c7 / dark #2e3a3f` | Dividers and outlines |
| `--color-danger` | `#b3261e / dark #ff8a80` | Form errors and error markers |

- Use tokens (`var(--…)`), never a new literal colour. A new colour is a new token, added here in the same change.
- Change fill and foreground as a pair, and check contrast (WCAG AA: 4.5:1 for text, 3:1 for large text and UI parts).

### Type

No web font is loaded: `--font-body` is the system stack. Sizes: `--font-size-body` 1rem, `--font-size-small` 0.875rem, `--font-size-title` 1.5rem.

### Spacing and layout

Scale `--space-1` 0.25rem, `--space-2` 0.5rem, `--space-3` 1rem, `--space-4` 1.5rem, `--space-5` 2rem. Phone first: a single column under 720px; the map and the stop list sit side by side above it.

### Borders, radii, shadows

`--radius` 0.5rem on cards and inputs; 1px `--color-border` lines; no shadows yet.

### States and motion

- Hover, active, selected, disabled and focus each have one treatment. Focus is always visible.
- Respect `prefers-reduced-motion`: decorative motion stops, essential motion shortens.

## Components

<!-- harness: one short entry per shared component: what it is for, its source file, its variants, what not to do. Each entry is a file of its own, docs/style-guide/entries/<slug>.md holding one list item (`npm run new -- style-entry --name N --text T`), so parallel PRs that add or change entries do not edit the same file; they show at the line below in name order, and `npm run new -- style-guide` prints the guide with them. Split a long one into docs/style-guide/<Component>.md. -->

Shared UI components live in [`src/app/shared/`](../src/app/shared/README.md) and follow the **Bricks-ready contract** (`F-010-T01`) so they can move to 🧱 bricks (`@voidbrain/bricks`, tracked in `F-010`) without edits:

- **Inputs and outputs only:** data enters via Angular signal `input()` / `model()` and leaves via `output()` (plus content projection where needed). No app services injected.
- **Tokens only:** every colour, font, spacing and radius comes from `var(--…)` tokens defined in [`src/styles.scss`](../src/styles.scss) — never literal colours or page-specific layout coupling.
- **Import boundary (ESLint-enforced):** `eslint.config.mjs` enforces `no-restricted-imports` on `src/app/shared/**/*.ts`, blocking imports from `pages/`, `core/`, `data/` (storage and API clients), `maps/`, `server/`, `app.*`, `@angular/common/http` and `@angular/router`.
- **Catalogue entry:** each shared component gets an entry below in the same PR that adds or changes it.

Bricks has no map component yet, so the map stays in `src/app/maps/` until `F-010` moves shared pieces.

- **Map view** (`hobo-map-view`, [`src/app/maps/map-view.ts`](../src/app/maps/map-view.ts)): Leaflet with OpenStreetMap tiles; the attribution stays visible, on `--color-surface` in `--color-text` with underlined `--color-accent` links, so it passes axe in light and dark (F-017-T01). Inputs `markers` (`{ location, label }`), `routes` (one line per leg, the `geometry` from `/api/maps/route`), `tiles` and `label` (the region's accessible name); output `picked` emits a wrapped `{ lat, lng }` when the map is clicked or the keyboard-operable **Use map centre** button is activated after zoom level 10. Before that, the button announces that the user must zoom in to a local area. Route lines in `--color-accent`; markers are `--color-accent` dots with a `--color-surface` ring and the place name as tooltip; a visually hidden list reads the places out. A 1px `--color-border` frame with `--radius`, at least 16rem tall. It fits its view to the markers and lines.

Component entries live one per file in `docs/style-guide/entries/`; `npm run new -- style-guide` prints this guide with them in place of the line below.

<!-- style-entries -->

## UI families

<!-- harness: a project with UI. One row per family of drawn things: a step or item, a group of them, a panel, a side panel or dialog, a table, a chart, a status mark. Name the one shared part that draws it (the shared library's part first, else this project's), its sizes or variants, and any project-local exception with its reason (also in the work's record). The audit's code area reads this list; a shared library keeps its own list, which consuming projects point at. A project without UI deletes this section. -->

Shared parts follow the Bricks-ready contract above and move to 🧱 Bricks under F-010; Bricks keeps its own family list.

| Family | Shared part | Sizes or variants | Local exceptions (reason) |
|---|---|---|---|
| Map | `hobo-map-view` (`src/app/maps/map-view.ts`) | markers, routes, tiles | Local: Bricks has no map component yet (F-010) |
| Photo picker and thumbnails | `hobo-place-images` (`src/app/pages/places/place-images.ts`), in the place editor | thumbnails with a Remove button each; a credit line under an image that has one (author · licence · source, the source linked; `--font-size-small`, `--color-muted`, link `--color-accent`; F-018-T04); busy and error states | Local: Bricks has no photo strip yet (🧱 Bricks:F-063, after its `bx-file-drop` F-043-T01); B-003 wired it |
| Warning before Save | `.dates-warning` in the trip editor (`src/app/pages/trips/trips-page.html`) | bold body text with a `--color-danger` line at its start; under the fields that caused it (`role="status"`) and again above Save, which it describes | Names what Save will remove and how to keep it; an error uses `.field-error`. What Save will change without losing anything is a plain line above it, `.dates-note` |
| Tabs | plan tabs in the trip editor (`src/app/pages/trips/trips-page.html`, `role="tablist"`, arrow keys, Home, End, manual activation) | one tab per trip plan | Local until the move to 🧱 Bricks (F-010-T02); 🧱 Bricks `bx-tabs` replaces it with the adoption (F-006-T02) |
| Tag next to a name | `.home-tag` in the places list (`src/app/pages/places/places-page.html`) | one: `Home`, text in a 1px `--color-accent` border | Local until the move to 🧱 Bricks (F-010-T02) |

## Accessibility

- Every interactive element is reachable and operable by keyboard, with a visible focus and an accessible name.
- When the pressed control goes away or is disabled, focus moves to what comes next: the title of the part that opened or changed, the field to fill again, or the item that moved. It never falls back to the page (B-015).
- Colour never carries meaning alone. Text meets WCAG AA contrast on its real background.
- Images that carry meaning have alt text; decorative ones have `alt=""`.

## Assets

Static assets live in `public/`. Place photos are the owner's data and stay out of git (F-002-T03): they live in the local server's git-ignored data folder, with GPS metadata stripped on import. Map tiles are © OpenStreetMap contributors and the attribution stays visible on every map.

## Writing in this repository

- Plain English, short sentences, active voice. Say what is, not what might be.
- Name things as the code names them: files, functions, commands in backticks, linked when they are paths.
- Dates are absolute (`2026-10-29`), never "yesterday" or "last week".
- One owner per fact: link to it rather than restating it. AGENTS for how to work, the backlog for status, this guide for look and voice, README for what the product does.

## Errors in code

- A program says what it could not do. Never catch an error and drop it: answer it (show it, return it, throw it on) or leave a comment beside it that says why nothing is done. `check:rules` refuses a new one in JavaScript and TypeScript and counts those that stand; the list only gets shorter.
- A list that was cut says so, with the number that is left ("… and 5 more"): a part is never shown as the whole. Cut with `cut` and `cutLine` from `tools/cut-lists.mjs`, and point `cutListProblems` at each of the project's own lists in a test.

## Keeping it in step

A change that adds or alters a token, a text style, a shared component or the voice updates this guide in the same PR (a component: its entry file under `docs/style-guide/entries/`). A design doc that disagrees with the code becomes a backlog record.
