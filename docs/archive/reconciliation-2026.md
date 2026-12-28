# Reconciliation log 2026

## Archived Other changes

**Reconciliation, 2026-11-26 (main `975baa8`).** PRs #1-#9 merged on green PR CI and green main runs; F-007-T01 (#8) and F-007-T03 (#9) closed. Harness reconciled from v10.21.3 to v10.21.4 (#10) and to v10.24.1 (#18, 2026-11-26; the owner authorised it in chat, "ok to all", although the template backlog is not empty). F-013-T01 (#11) closed on green CI.

## 2026-11-27 — main `cb4d7c0`

PRs #12–#21 merged on green CI (#18, #20 harness reconciles, no record; #21 coordinator:ID prefix on F-007, F-010, F-011). Closed F-001 (#1, #3) and steps F-002-T01 (#5), F-002-T03 (#7), F-003-T01 (#6), F-004-T01 (#4), F-007-T02 (#12), F-016-T01/T02 (#14), F-016-T05 (#15); F-012 closed in #17.

## 2026-11-27 — main `3b7f25d`

PR #22 merged on green CI; it reconciled the backlog through `cb4d7c0`. PRs #12–#22 have green CI. #18 and #20 were harness maintenance with no feature record; #21's record references are present. Token and skills reviews are recorded for F-016-T03.

## 2026-11-27 — main `e4beef8`

PRs #22–#24 merged on green CI. #22 reconciled through `cb4d7c0` and had no feature record; #23 delivered F-002-T02 and F-016-T03, now closed on CI 45964356626; #24 delivered F-002-T04 and its review fixes (CI 45969402653). F-002-T02 and F-002-T04 owner walkthroughs remain pending. F-016-T04 remains planned because run 45879436183 was scheduled before its acceptance date.

## 2026-11-27 — main `1d7727d`

PR #25 merged on green CI. F-002-T02 and F-002-T04 owner walkthroughs remain pending; F-016-T03 closed on #23's CI, while F-016-T04 remains planned because its latest scheduled run predates its acceptance date.

## 2026-11-27 — main `cf2473c`

PRs #25 and #26 merged on green CI. #26 delivered the required-name error accessibility fix and recorded a fresh-context independent review with no findings. F-002-T02 and F-002-T04 owner walkthroughs remain pending. F-016-T04 remains planned; no qualifying scheduled run has been verified.

## 2026-11-27 — main `93370f3`

PR #27 merged on green CI 45980660890; it explains missing OpenRouteService configuration and guards map-centre picks below zoom 10. The owner confirmed F-002-T02 passed; the F-002-T04 location walkthrough remains pending.

## 2026-11-27 — main `d52f88e`

PR #28 merged on green CI 45992151509; F-002-T05 implemented category/tag filtering, grouping and taxonomy management. F-002-T02 owner walkthrough remains passed; the F-002-T04 location walkthrough remains pending.

## 2026-11-27 — main `32c2b33`

PR #29 merged on green CI 45995525201; F-002-T06 protects trip stops and endpoints from place deletion. F-002-T02 owner walkthrough remains passed; the F-002-T04 location walkthrough remains pending.

## 2026-11-27 — main `cea3294`

PR #30 merged on green CI 46002161841; F-003-T02 implements the trip editor. F-002-T02 owner walkthrough remains passed; the F-002-T04 location walkthrough remains pending.

## 2026-12-01 — main `e9e9410`

PRs #31 (F-003-T03) and #32 (relative harness template path) merged on green CI. Reconciling `project-harness v10.26.0` (from v10.24.2: optional step `runner` field, B-127, F-110).

## 2026-12-03 — harness v10.27.0

PR [#36](https://github.com/voidbrain/hobo/pull/36) reconciles `project-harness` to v10.27.0 (from v10.26.0: optional step `areas` field in work-items/parallel-work/steps). One-time owner exception (🚦 Coordinator:F-035-T01): reconciled although the harness backlog is not empty; 10.27.1 and 11.0.0 skipped.

## 2026-12-03 — areas (🚦 Coordinator:F-035-T03)

PR [#37](https://github.com/voidbrain/hobo/pull/37) adds `docs/areas.json` (this project's ordered area list) and tags every open step with its record's area. Owner decision 2026-12-03; the owner confirms the lists in 🚦 Coordinator:F-035-T04.

## 2026-12-13 — main `0b55518`

Health sweep #48: PRs #31–#47 (15) merged with no failing check. Harness reconcile not done here.

[#48](https://github.com/voidbrain/hobo/pull/48), records only, solution health sweep of 2026-12-13 on main `0b55518`: the CI of every PR merged since the previous entry was read (none failed); PRs named by no record until this entry, all records-only sweeps, reconciles, releases or dependency bumps: #33 (harness 10.26.0 reconcile), #40 (verify sweep), #41 (minimatch bump).

Conversion check: the backlog built at 1345816 and at 0b55518 (after #47, records as JSON) compared per record: all 19 records present, no step lost its status, PRs or dependencies, every record PR reference is still in the JSON and prose sources.

## 2026-12-14 — main `e36879a`

PRs #48–#53 merged on green CI. #48: records-only health sweep, no record; #49: B-002, F-016; #50: F-021; #51: B-002, F-020, F-022; #52: F-020, F-023; #53: B-003, F-015, F-018.

Records-only reconciliation sweep [#54](https://github.com/voidbrain/hobo/pull/54): closed F-015-T01, F-022-T01, F-023-T01 and B-002-T01 on their merged PRs and green CI; B-002 (every alert reads fixed), F-016 (all five steps closed, scheduled Maintenance runs passed), F-022 and F-023 close. F-020-T01 moves from planned to implemented on #47, #51 and #52; the UI baseline waits on project-harness:F-139-T04, audit.enforce is F-015-T02, docs/entities.json is not adopted yet. Left open: F-003, its owner walkthrough in docs/manual-checks/places-and-trips.md is still pending.

## 2026-12-14 — main `19a83bd`

PRs #54–#58 merged on green CI; main CI on `19a83bd` green (e2e job included). #54: F-020; #55: B-003, F-017; #56: F-015; #57: F-020, F-024; #58: F-017, F-020, F-024.

Records-only closing sweep [#59](https://github.com/voidbrain/hobo/pull/59): closed B-003-T01 (#55), F-015-T02 (#56), F-024-T01 (#57) and F-017-T02 (#58); B-003 and F-015 close and move to the 2026 archive. Left open: F-017 (F-017-T01 axe pass planned; F-017-T03 is an owner step: branch protection read ["check","e2e"] on 2026-12-14 per `gh api`, but it is not closed here), F-024 (F-024-T02 waits on Bricks#338), F-020 (remaining parts as listed in F-020-T01).

## 2026-12-14 — step categories (🦺 Harness:F-127-T03)

[#61](https://github.com/voidbrain/hobo/pull/61), records only: every step names its category, from `work-items.mjs categories` and the owner's answer of 2026-12-14 (only the rows without a proposal named); `workItems.categoryRequired: true` records the project as migrated. 36 open steps: 24 code, 8 owner-check, 3 docs, 1 evaluation. 28 verified and closed steps: 23 code, 4 docs, 1 owner-check.

## 2026-12-14 — axe pass, F-017 closes (main `4de50f5`)

[#62](https://github.com/voidbrain/hobo/pull/62): F-017-T01 adds the axe pass (`e2e/axe.spec.ts`) to the required e2e job: `/`, `/places`, `/trips` and the place form with its map, light and dark. The seeded unlabeled-input fixture failed the e2e job first (CI run 49271609604); the Leaflet attribution link was the one real finding, fixed with tokens. With F-017-T02 (#58) and F-017-T03 (#60) closed, F-017 closes and moves to the 2026 archive. Since the last header: #59 (closing sweep), #60 (F-017-T03) and #61 (step categories) merged on green CI.

## 2026-12-14 — main `acd26b2`

Closing sweep, records only ([#75](https://github.com/voidbrain/hobo/pull/75)): PRs #62–#69 merged on green CI. Closed F-025 and steps F-006-T01, F-007-T05, F-008-T01. Kept implemented: F-004-T02 and F-004-T03 (component tests only; the browser screenshot is F-004-T04), F-020-T01.
## 2026-12-14 — merge train #74

Merge train #74: #70, #72, merged together from main and tested by one CI run; each PR keeps its own merge commit and its own record names.

## 2026-12-14 — merge train #84

Merge train #84: #81, #83, merged together from main and tested by one CI run; each PR keeps its own merge commit and its own record names.

## 2026-12-15 — merge train #93

Merge train #93: #89, #91, merged together from main and tested by one CI run; each PR keeps its own merge commit and its own record names.

## 2026-12-15 — merge train #95

Merge train #95: #92, #94, merged together from main and tested by one CI run; each PR keeps its own merge commit and its own record names.

## 2026-12-15 — merge train #103

Merge train #103: #101, #102, #100, merged together from main and tested by one CI run; each PR keeps its own merge commit and its own record names.

## 2026-12-16 — main `33aa958`

PRs #62-#106 merged on green CI; closing sweep #107 closes 14 steps and records B-006 and F-032. #106's main CI still queued (F-033-T01 waits). #74, #75, #84, #93, #95, #103: trains and records-only, no record.

Detail: PRs #62-#106 merged on green PR CI; main CI green on every run since 2026-12-13 except #106's, still queued at the sweep (F-033-T01 stays implemented until it passes). No record names #74 and #103 (merge trains #70-#72 and #101, #102, #100), #84 (train #81-#83), #93 and #95 (trains #89-#91 and #92-#94) and #75 (a records-only close): trains and records-only PRs change no feature. Closed steps B-006-T01, F-005-T01, F-008-T02, F-008-T06, F-008-T07, F-011-T01, F-011-T02, F-011-T04, F-011-T05, F-018-T01, F-018-T02, F-018-T03, F-018-T05, F-032-T01; closed records B-006 and F-032. Left open on purpose: B-004-T01 and B-005-T01 (acceptance asks for before and after screenshots in #81, which has none), F-004-T04 (owner screenshot), F-005-T02, F-006-T02 and F-018-T04 (no visual check), F-008-T04 (Funnel exposure unverified), F-011-T03 (NERV release tag), F-019-T02 (nothing installed, the owner's off-host destination), F-020-T01 (remaining parts as recorded), F-033-T01 (main CI pending).

## 2026-12-16 - Harness 14.8.1

Patch reconcile 14.8.0 -> 14.8.1 (lane HP, B-195, #109): tools/work-items.mjs copied from the v14.8.1 tag; .harness.json lists records-json.md as adapted and parallel-work-tasks.md as copied. Maintenance review recorded; check-harness --strict matches v14.8.1.

## 2026-12-16 — main `9b0d68a`

Closing sweep #111, records only, after derived-closing #110: 5 steps closed and 12 records archived.

Closed: F-005-T02, F-008-T04, F-011-T03, F-018-T04, F-033-T01. Archived: B-004, B-005, F-005, F-006, F-011, F-018, F-026, F-028, F-029, F-030, F-031, F-033. B-001-T02 (live providers) and F-020-T01 (docs/entities.json) stay implemented; F-004-T04 waits on the owner.

## 2026-12-21 — main `775c0a3`

PRs #107-#112 merged on green CI, each named by its steps; this reconcile is PR #114. Closed F-002-T05 (#28) and F-002-T06 (#29); F-003-T02 kept verified (owner walkthrough pending, new F-003-T04), F-004-T04 kept implemented (screenshot not attached); F-007 evidence archived verbatim.
## 2026-12-21 - Harness 14.9.0

Reconcile 14.8.1 -> 14.9.0 (F-034-T01, PR #113), run in the owner's full maintenance sweep of 2026-12-20 ("full sweep, all repos, distributed") although the template backlog is not empty. Copied from the v14.9.0 tag: tools/merge-when-green.mjs, work-items.mjs, rule-load.mjs, check-conventions.mjs and nine docs/agents pages; adapted files carry the 14.8.2 and 14.9.0 template diffs, project lines kept. Maintenance review recorded; check-harness --strict matches v14.9.0.

## 2026-12-21 — main `63a058e`

Closing sweep #116, records only, against PRs #115, #113 and #114, all merged on green CI (ci:status 2026-12-21): F-034-T01 closed and F-034 archived (#113). #114 was the 2026-12-21 reconcile and #115 the full audit of 2026-12-20 (B-007, F-008-T08, F-008-T09).

Kept implemented: B-001-T02 (live providers with the owner's key), F-004-T04 (screenshot not attached to #80), F-020-T01 (docs/entities.json not adopted). Audit not due: check:audits reads every area fresh (full report 2026-12-20).

## 2026-12-22 — main `989671b`

PRs #113 to #116 merged on green CI; this reconcile is PR #118. Closed B-001-T02, F-004-T04, F-020-T01; archived B-001 and F-004. Opened B-008, B-011, B-012 and F-020-T02.

No full audit: check:audits reads all eight areas fresh (2026-12-20) and no product file changed since its baseline 775c0a3. Main is on Harness 14.9.0; 14.11.0 is out and was not reconciled here. B-009 and B-010 are unused: the ID reservation skipped them and no pushed branch has them.

## 2026-12-22 — main `6fab7d9`

Closing sweep #121, records only: PRs #117 to #120 merged on green CI. Closed B-008-T01, B-011-T01, B-012-T01 (#119) and B-013-T01 (#120) and archived their records. No step is left implemented.

## 2026-12-22 — merge train #129

Merge train #129: #126, #128, merged together from main and tested by one CI run; each PR keeps its own merge commit and its own record names.

## 2026-12-22 — main `3867823`

Closing sweep #135, records only: PRs #122, #123, #125 to #128, #130 and #132 merged on green CI. Closed B-007-T01, B-014-T01, B-015-T01, B-017-T01 and B-018-T01 and archived their records; closed F-003-T04, F-003-T05 and F-037-T01, whose records stay open for F-003-T06 and F-037-T02. The derived closing #131 (B-007-T01) is contained here. The owner's install had not happened: B-017, B-018, F-003-T05 and F-037-T01 close on tests and on rehearsals in a scratch home. No step on main is left implemented; #133 (F-019) and #134 (F-008-T08) are open.

## 2026-12-22 — main `19849f5`

Closed B-020 with #141: PRs #138 and #140 merged on green CI, both reviews approve. B-021 stays open for B-021-T04, which #141 carries; its other steps (#139, #140) are merged and close with it in the next sweep. #133 (F-019) is an open draft.

## 2026-12-22 — main `9e1230a`

Closed B-021 with #142: PRs #139, #140 and #141 merged on green CI. #142 carries F-008-T09 and F-020-T02, both implemented and open until it is merged, and records B-022, F-008-T13, F-020-T03, F-020-T04 and F-020-T05. #133 (F-019) is an open draft.

## 2026-12-22 — main `801e637`

Closing sweep #147, records only: PRs #142 to #146 merged on green CI, and #134, #136 and #137 before them. Closed B-022 and F-003 with their last steps and archived them; closed F-008-T08, F-008-T09, F-008-T11 to F-008-T14, F-020-T02, F-020-T04 and F-020-T05. No step on main is left implemented. Still open: the share page with the real launchd and Tailscale (F-008-T05, owner), an exported file in real apps (F-008-T10), and `server/` in the shared-concept check (F-020-T03, waits for project-harness:B-220-T01). No model has run the Home cases of the Gauntlet pack (nerv:F-120-T11). #133 (F-019) is an open draft.

## 2026-12-28 — main `7d88257`

Records only: PRs #147, #148, #150 to #155, #157 to #167 merged on green CI. Closed B-023 (#151), B-024 (#154), F-035 (#148), F-038 (#158) and F-039 (#148, #152), each checked on main by a reader who built none of it. Closed F-042-T01 (#167) on the main session's review; F-042 stays open for the owner's answer, which is given, and its build. Left implemented, not checked here: B-026 to B-029 (#162 to #165) and B-031 (#166). #133 (F-019), #149 (domutils) and #156 are open.

## 2026-12-28 — main `4103fa1`

Records only: PRs #168 and #169 merged on green CI. Closed B-026 (#162) and B-028 (#164), each replayed on main with and without its fix. The closer had reviewed both PRs and wrote none of their code (a line of DESIGN.md in #162, tests in #164). Left implemented for someone else to close, because the closer wrote part of the code: B-027 (#163), B-029 (#165), B-031 (#166) and F-042-T03 (#169). #133 (F-019), #149 (domutils) and #156 are open.

## 2026-12-28 — main `ba01a4a`

PR #170 merged on green CI. #171 closed B-027 (#163), B-029 (#165), B-031 (#166) and F-042 (#167, #169), each replayed on main with its fix taken out, by a reader who built none of them; he added one test of B-029. #133 (F-019), #149 (domutils) and #156 are open.
