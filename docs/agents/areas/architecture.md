# Hobo: architecture

Moved out of AGENTS.md, word for word, so a session starts with less to read. Read it before you change code: its rules are as binding as AGENTS.md.

## About the project

It is a component of the coordinator solution (`voidbrain/coordinator`).

## Commands

```bash
npm run lint              # ESLint: TypeScript, Angular templates and accessibility, the framework-free core
npm test                  # Vitest unit tests (ng test), then the server's (node --test)
npm run e2e               # Playwright browser suite, also the required CI job e2e
npm run build
npm run typecheck
npm run check:fast        # pre-push bundle: format, lint, typecheck, backlog, work items, rules
```

## Architecture

- `src/app/core/` is plain TypeScript with no framework imports (only `signal`, `computed`, `untracked` allowed), so it stays unit-testable (enforced by ESLint `no-restricted-imports` and `npm run check:conventions`). Put logic there (totals, what-if, variants) and keep components thin.
- Map, routing and geocoding go through one provider adapter: providers run in `server/`, the Leaflet map component in `src/app/maps/`; nothing else calls a provider. Distances in metres and times in whole minutes inside; `km` and `h min` only in the UI.

## Known pitfalls

- Angular 22's generated `tsconfig.json` has no `"strict": true`; Hobo sets it with `strictTemplates`. Keep both.
- A provider quota (OpenRouteService free key) runs out fast if a what-if re-queries legs: always read the leg cache first.
