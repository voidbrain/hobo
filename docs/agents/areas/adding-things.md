# Hobo: adding things

Moved out of AGENTS.md, word for word. Read it before you add one of these: its rules are as binding as AGENTS.md.

## Adding things

- **A page**: a lazy route in `src/app/app.routes.ts`, the component under `src/app/pages/<name>/`, its spec, and tokens from the style guide.
- **A domain rule** (totals, ordering, time on site): a pure function in `src/app/core/` with its spec first, then the component that shows it.
- **A provider** (routing, geocoding, tiles): an implementation of the adapter interface (F-007) with recorded fixtures; never a live call in tests.
- **A UI component or view**: first search the solution's shared UI library, 🧱 Bricks, and this project's own parts (the style guide's Components and UI families). Reuse or extend what exists, in the library first; a project-local copy needs its reason recorded: in the work's record, and in the UI families table.
