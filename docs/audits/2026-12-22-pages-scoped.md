# Audit: trips and places pages (scoped), 2026-12-22

## Baseline

Commit `989671b7c6f406d08b7d4b52b997292122ebbd01` (main after #116); scoped audit (logic, the two pages only). Not a full audit: the [2026-12-20 full audit](2026-12-20-full.md) at `775c0a3` is two days old and `git diff 775c0a3 989671b` over `src`, `server`, `e2e`, `public`, the package files and `.github` is empty, so its results for all eight areas still apply.

## Scope and method

The full audit read `trips-page.ts` and `places-page.ts` only in the traced paths and had no browser session. This look reads both files, `places-page.html` and `src/app/maps/trip-legs.ts` in full, then reproduces each suspicion in headless Chromium against the local server with a fresh data folder (scratch Playwright specs, not committed; invented places; `/api/maps/route` and `/autocomplete` mocked, map tiles blocked). It also checks that the earlier findings are recorded and still true.

## Results

| Area | Result | Evidence | Limits |
|---|---|---|---|
| logic | checked | Both pages read in full; findings 1 to 3 reproduced in the browser. Working as written: one plan sends one request per leg, a ticked day shows its own totals and legs, the trip map has no centre picker and the places map keeps it, typing a place name lists the results ([screenshot](2026-12-22-trip-editor.png)) | These pages only; no live provider; no screen reader |

## Findings

| # | Classification | Area, location | Evidence | Impact, confidence | Recommendation | Owner |
|---|---|---|---|---|---|---|
| 1 | Confirmed defect | logic: `places-page.ts` `save`, `applyTaxonomy` | Place form open on a place in category Old; Old renamed to New; form still shows Old; Save writes Old back | The owner's rename is undone for that place, silently. High for categories; tags by reading | Failing page test first | B-011 |
| 2 | Confirmed defect | logic: `trips-page.ts` `loadLegs`, `loadVariantLegs`; `trip-legs.ts` `fetchTripLegs` | 3 legs: 3 requests with one plan, 6 with two plans | Twice the requests; twice the provider quota when the leg cache is cold (by reading `cachedMapProvider.route`). High for the page | One request per leg while it is in flight | B-008 |
| 3 | Confirmed defect | logic: `places-page.ts` `save`, `cancel` | After Save place and after Cancel `document.activeElement` is `BODY`; no status text after Save | Keyboard and screen-reader users lose their place; the trips page handles it. High | Focus the title and announce the save, as trips does | B-012 |

Findings of 2026-12-20, checked on this baseline: 1 (B-007), 2 (F-008-T08) and 3 (F-008-T09) recorded, planned and still true; 4 (proposal P1, share links in the editor) still open for the owner; 5 and 6 unchanged, report only; 7 done (#113); 8 done (#114).

## Recommendations

B-007 first (wrong numbers), then B-011 (lost edits), then B-008 and B-012.

## Backlog references

B-008, B-011, B-012 (new); B-007, F-008-T08, F-008-T09 (open); B-001-T02, F-004-T04 and F-020-T01 closed and F-020-T02 opened in the same PR (#117).

## Checks performed

`npm ci`; `npm run check:fast`; `check:audits`; `check:freshness`; two scratch browser runs; `gh api` for open alerts (code-scanning, Dependabot and secret-scanning: 0 each); records, steps and archive searched for duplicates.

## Deferred work

The fixes. Main is on Harness 14.9.0 while 14.11.0 is out: not reconciled here.

## Limits

Two pages, mocked providers, one browser, no phone. No audit finds every defect.
