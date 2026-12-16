# Closed backlog — 2026

Closed records, moved from the [active backlog](../BACKLOG.md) with their full history. Dated evidence, not current status.

<!-- archive-recap:start -->
## Weekly closure recaps

Closed records in this archive, grouped by closing date (Monday–Sunday). Links open the first section for that week; current status stays in the active backlog.

| Closing week | Features closed | Bugs closed |
|---|---:|---:|
| [2026-12-14 – 2026-12-20](#archive-week-2026-12-14) | 7 | 3 |
| [2026-11-23 – 2026-11-29](#archive-week-2026-11-23) | 2 | 0 |
<!-- archive-recap:end -->

<a id="archive-week-2026-11-23"></a>
## Closed 2026-11-26

### F-012

**Shared maps/geo package with openbando (candidate)**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-11-26: solution:F-016-T08 review docs/reviews/2026-11-shared-assets/blocks.md (verdict: not yet; owner 'ok to all' 2026-11-26), hobo#17.

| | |
|---|---|
| **Issue** | The maps and geo domain is shared with openbando, which uses Leaflet and its own geo maths in `src/app/core/geo.ts`. A shared package could serve both. This is a candidate, not a decision. |
| **Reproduce** | — |
| **Check** | A dated comparison of Hobo's `src/app/maps/` and openbando's geo code lists the shared functions and proposes, for a function both projects would import, a package in blocks (through a coordination record); or the record closes with the reason not to share. |

<details>
<summary>Next action, estimates and PR history</summary>

**Next action / closure evidence:** Closed 2026-11-26: solution:F-016-T08 review docs/reviews/2026-11-shared-assets/blocks.md (verdict: not yet; owner 'ok to all' 2026-11-26), hobo#17. 2026-11-25: step plan adopted with the record (owner-approved project setup, `workItems.featurePlans`): F-012-T01.

2026-11-26: cross-project audit proposal 7, accepted by the owner in chat 2026-11-26 ("accept all 17 proposals"): F-012-T01 compares `src/app/maps` with openbando's `core/geo.ts`; a function both would import is proposed as a blocks package through a coordination record, otherwise the step closes with the reason (shared domain logic goes to blocks only once two projects import it, not to the coordinator; DOMAINS.md). PR [#13](https://github.com/voidbrain/hobo/pull/13).

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | [#1](https://github.com/voidbrain/hobo/pull/1) |
| Opened | 2026-11-25 |
| Verification | Pending |
| Reviewed | 2026-11-25 |

</details>

---

## Closed 2026-11-27

### F-001

**Angular scaffold and project harness**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-11-27: #1 (CI 45701898058) and #3 (CI 45711964797) merged on green CI; branch protection and auto-merge active.

| | |
|---|---|
| **Issue** | Hobo needs an Angular 22 app (standalone components, signals, strict TypeScript and templates) and the 🦺 project harness (core + angular) before feature work starts. Approved by the owner on 2026-11-25. |
| **Reproduce** | `npm ci && npm run check:fast && npm test && npm run build` on a fresh clone. |
| **Check** | The first PR's CI (`check` job) is green: harness checks, lint, format, unit tests with coverage, type check and build. Branch protection and auto-merge are set by the owner. |

<details>
<summary>Next action, estimates and PR history</summary>

**Next action / closure evidence:** Closed 2026-11-27: #1 (CI 45701898058) and #3 (CI 45711964797) merged on green CI; branch protection and auto-merge active. 2026-11-25: step plan adopted with the record (owner-approved project setup, `workItems.featurePlans`): F-001-T01, F-001-T02.

2026-11-25: F-001-T02 closed. The owner applied the settings on 2026-11-25; verified the same day with `gh api repos/voidbrain/hobo/branches/main/protection`: a pull request is required (0 approvals), required status check `check`, enforce_admins on, force-pushes and deletions off; and `gh api repos/voidbrain/hobo`: allow_auto_merge and delete_branch_on_merge on.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | [#1](https://github.com/voidbrain/hobo/pull/1); [#3](https://github.com/voidbrain/hobo/pull/3) |
| Opened | 2026-11-25 |
| Verification | Unit/integration · 2026-11-27 · #1 CI 45701898058 and #3 CI 45711964797 green; repository settings verified |
| Reviewed | 2026-11-27 |

</details>

---

<a id="archive-week-2026-12-14"></a>
## Closed 2026-12-14

### B-002

**Open Dependabot and code-scanning alerts of 2026-12-13**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-14: Fixed in #49 (lockfile: cross-spawn 7.1.2, css-what 8.1.0) on green CI; GitHub reads Dependabot #2–#7 fixed 2026-12-13, #44 and #45 closed, code-scanning #1 fixed 2026-12-13 by the Harness reconcile #51. Closed 2026-12-14 by the reconciliation sweep.

| | |
|---|---|
| **Issue** | The coordinator's security-alerts entry on 2026-12-13 reads 4 Dependabot alerts (#2, #3, #4 cross-spawn < 7.1.1; #7 css-what < 8.1.0; transitive, dev) and 1 code-scanning alert (#1 js/regex-injection in the copied tools/work-usage.mjs:975, project-harness:B-142); Dependabot PRs #44 and #45 are open. |
| **Reproduce** | gh api repos/voidbrain/hobo/dependabot/alerts?state=open and gh api repos/voidbrain/hobo/code-scanning/alerts?state=open |
| **Check** | After the fix PR merges, the four Dependabot alerts read fixed and #44, #45 close; code-scanning #1 closes when the harness release with project-harness:B-142 is reconciled. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-14: Fixed in #49 (lockfile: cross-spawn 7.1.2, css-what 8.1.0) on green CI; GitHub reads Dependabot #2–#7 fixed 2026-12-13, #44 and #45 closed, code-scanning #1 fixed 2026-12-13 by the Harness reconcile #51. Closed 2026-12-14 by the reconciliation sweep. 2026-12-13: opened; B-002-T01 implemented in [#49](https://github.com/voidbrain/hobo/pull/49): lockfile on cross-spawn 7.1.2 and css-what 8.1.0 (supersedes #44, #45); code-scanning #1 waits for the harness release with project-harness:B-142. No alert dismissed.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-13 |
| Verification | Pending |
| Reviewed | 2026-12-13 |

</details>

---

### F-016

**Turn on the dormant procedure settings and prove the maintenance workflow runs**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-14: Steps T01–T05 closed on green CI (#14, #15, #23, #49); scheduled Maintenance runs passed 2026-12-05 to 2026-12-09. Closed 2026-12-14 by the reconciliation sweep.

| | |
|---|---|
| **Issue** | The 2026-11-26 dormant-checks sweep (coordinator `docs/audits/2026-11-26-dormant-checks.md`, rows S1, S2, S3, S5, W1) found no periodic reviews (`reviews` unset), coverage regressions that only warn (`coverage.enforce` unset), work-usage measurement off, no `behaviour.runner`, and a daily maintenance workflow that had never run (the repository was created on 2026-11-25). |
| **Reproduce** | `.harness.json` on `main` `fc67aa3`: no `reviews`, no `coverage.enforce`, `workUsage.enabled: false`, `behaviour` `{times: 3}`; `gh run list --workflow maintenance.yml`: no runs. |
| **Check** | `.harness.json` sets `reviews` (token, architecture, skills at 30 days), `coverage.enforce: true` (switched on by F-016-T05 once a current baseline is on `main`: under enforce the check reads the baseline from `origin/main`, so the PR that refreshes it cannot enforce it), `workUsage.enabled: true` and `behaviour.runner`; the first architecture review with its outside-landscape comparison is `docs/reviews/architecture/2026-11-26.md`; CI passes with enforcement on (or a real drop is fixed or recorded); a manual maintenance run passed (run 45798434567, 2026-11-26), and F-016-T04 verifies a scheduled run on or after 2026-11-27. First token and skills reviews are in `docs/reviews/token/2026-11-27.md` and `docs/reviews/skills/2026-11-27.md` (F-016-T03). |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-14: Steps T01–T05 closed on green CI (#14, #15, #23, #49); scheduled Maintenance runs passed 2026-12-05 to 2026-12-09. Closed 2026-12-14 by the reconciliation sweep. 2026-12-13: F-016-T04 closed in [#49](https://github.com/voidbrain/hobo/pull/49): scheduled Maintenance freshness runs passed 2026-12-05 to 2026-12-09. 2026-11-27: F-016-T01 and F-016-T02 ([#14](https://github.com/voidbrain/hobo/pull/14), CI 45801540013) and F-016-T05 ([#15](https://github.com/voidbrain/hobo/pull/15), CI 45802414492) closed on green CI. F-016-T03's first token and skills reviews in [#23](https://github.com/voidbrain/hobo/pull/23) closed on green CI 45964356626. F-016-T04 remains planned: the scheduled `maintenance.yml` run 45879436183 passed on 2026-11-26, before its on-or-after-2026-11-27 acceptance date. 2026-11-26: F-016-T05 implemented in #15 after #14 merged: `coverage.enforce` true against the refreshed baseline on `main`. Earlier 2026-11-26: owner decisions in chat: "Accept all fixes", "coverage enforcement all", "work-usage all", and "ok" to the behaviour runner (Claude Code, `claude -p`). F-016-T01 (settings) and F-016-T02 (first architecture review) implemented; with enforcement on, the first CI run failed against the baseline of `e1647d0`: `src/app/` functions 95.8 % → 92.1 %, a real drop from code merged since then without matching tests (#14 changes no source; lines and branches rose slightly). Recorded here; the baseline is refreshed to `main` in #14 (lines 90.9 %, branches 82.9 %, functions 92.1 %) and F-016-T05 turns enforcement on once it is on `main`; maintenance workflow dispatched by hand, run [45798434567](https://github.com/voidbrain/hobo/actions/runs/45798434567) passed. No behaviour campaign was run (each run costs agent time; on demand). `work:pr` is not a script here yet (sweep T7): PR numbers are written by hand. Verification: Unit/integration · 2026-11-27 · F-016-T01 and F-016-T02 (#14 CI 45801540013), F-016-T05 (#15 CI 45802414492) and F-016-T03 (#23 CI 45964356626) green; F-016-T04 pending: no qualifying scheduled run yet PR / evidence: [#14](https://github.com/voidbrain/hobo/pull/14) (F-016-T01, F-016-T02, CI 45801540013); [#15](https://github.com/voidbrain/hobo/pull/15) (F-016-T05, CI 45802414492); [#23](https://github.com/voidbrain/hobo/pull/23) (F-016-T03, CI 45964356626); [#25](https://github.com/voidbrain/hobo/pull/25)

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-11-26 |
| Verification | Pending |
| Reviewed | 2026-11-27 |

</details>

---

### F-022

**Reconcile to 🦺 Harness 13.2.0**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-14: Merged in #51 on green CI; check-harness matched v13.2.0. Closed 2026-12-14 by the reconciliation sweep.

| | |
|---|---|
| **Issue** | Harness v13.2.0 (2026-12-14) changes copied tools (backlog-index tar from a file, merged-worktree warning, record-number clashes, work-items refusals) and three adapted backlog pages; this repository is on 13.1.1 |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update and the adapted pages to reconcile |
| **Check** | check-harness matches v13.2.0; CI's work-items check step has GH_TOKEN; checks and CI green |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-14: Merged in #51 on green CI; check-harness matched v13.2.0. Closed 2026-12-14 by the reconciliation sweep. 2026-12-13: opened; first step F-022-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-13 |
| Verification | Pending |
| Reviewed | 2026-12-13 |

</details>

---

### F-023

**Reconcile Harness v14.0.0 (archive check in CI)**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-14: Merged in #52 on green CI; check-harness matches v14.0.0. Closed 2026-12-14 by the reconciliation sweep.

| | |
|---|---|
| **Issue** | Harness v14.0.0 (2026-12-14, with 13.2.1) is a major: check:tooling fails while a project carrying tools/archive-recap.mjs has no check:archive-recap CI step; the archive check refuses interleaved record blocks; copied tools changed and adapted pages gain the UI-library bullet and UI families. This repository is on 13.2.0 |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update and the adapted pages to reconcile |
| **Check** | check-harness matches v14.0.0; CI runs check:archive-recap; checks and CI green |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-14: Merged in #52 on green CI; check-harness matches v14.0.0. Closed 2026-12-14 by the reconciliation sweep. 2026-12-14: opened; first step F-023-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-14 |
| Verification | Pending |
| Reviewed | 2026-12-14 |

</details>

---

### B-003

**Place images cannot be added or seen in the app: the image component and upload call are wired to no page**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟡 Medium |

💻 **→ Human action required: No**<br />Closed 2026-12-14: #55 merged, PR and main CI green (19a83bd, e2e job included); owner check not required (agent look in browser recorded).

| | |
|---|---|
| **Issue** | F-002 requires images on a place (F-002.md Check: images are stored locally with GPS metadata stripped) and F-002-T03 (Attach images to a place; thumbnails) closed on #7. The server side works (POST and GET /api/places/:id/images, sanitizeImage), but PlaceImages (src/app/pages/places/place-images.ts, selector hobo-place-images) and PlacesApi.uploadImage (src/app/data/places-api.ts) are used only by their own spec: places-page.html has no image markup, so the owner cannot attach or see an image. check:conventions finds no unused export because the spec imports them. A second clue for the fix: the upload handler reads the place before awaiting the body and saves images from that copy (server/app.ts, POST /api/places/:id/images), so two uploads to one place at once can drop one reference and leave its file orphaned; uploading several chosen files one after another avoids it. Found by the full audit of 2026-12-14 |
| **Reproduce** | grep -c -i image src/app/pages/places/places-page.html prints 0; grep -rn 'filesChosen\\\|uploadImage' src/app outside the spec files finds only their definitions |
| **Check** | A failing places-page spec first: editing a place shows hobo-place-images; choosing files uploads each (in turn) and shows its thumbnail; removing one deletes it. Then the wiring, and an agent look in a browser at light and dark. Concurrent uploads either run one after another in the client or the server re-reads the place after the body, with a test |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-14: #55 merged, PR and main CI green (19a83bd, e2e job included); owner check not required (agent look in browser recorded). 2026-12-14: opened by the full audit (docs/audits/2026-12-14-full.md), PR #53; first step B-003-T01. 2026-12-14: B-003-T01 implemented: photos wired into the place editor (uploads in turn), the server re-reads the place after the body, browser test `npm run e2e`; the missing Bricks part is 🧱 Bricks:F-063. Design review (fresh context): no blocker; file input reset, focus after Remove and the error colour fixed; `e2e/` is outside typecheck, format:check and CI, for F-017-T02 with the CI wiring.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-14 |
| Verification | Pending |
| Reviewed | 2026-12-14 |

</details>

---

### F-015

**Full audit and audit enforcement**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-14: #56 merged, CI green on main 19a83bd; audit.enforce true, check:audits and check:freshness pass.

| | |
|---|---|
| **Issue** | Hobo has only a scoped audit (2026-11-25, which checked all eight areas), so no report of kind `full` exists and `audit.enforce` is off. The 2026-11-26 cross-project audit (coordinator, docs/audits/2026-11-26-cross-project.md, proposal 16) proposes a full audit, then enforcement. |
| **Reproduce** | `docs/audits/2026-11-25-baseline.audit.json` has `"kind": "scoped"`; `.harness.json` has `"audit": {"enforce": false}`. |
| **Check** | A report with manifest `kind: full` passes `npm run check:audits`, and `audit.enforce` is true. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-14: #56 merged, CI green on main 19a83bd; audit.enforce true, check:audits and check:freshness pass. 2026-11-26: step plan adopted with the record. The owner accepted all 17 cross-project audit proposals in chat on 2026-11-26 ("accept all 17 proposals"); this is proposal 16: F-015-T01, F-015-T02. PR [#13](https://github.com/voidbrain/hobo/pull/13). PR / evidence: [#13](https://github.com/voidbrain/hobo/pull/13)

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-11-26 |
| Verification | Pending |
| Reviewed | 2026-11-26 |

</details>

---

### F-017

**Axe accessibility pass per main route in the browser suite**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟡 Medium |

💻 **→ Human action required: No**<br />Closed 2026-12-14: PR #62: axe pass (e2e/axe.spec.ts) on /, /places, /trips and the place form, light and dark; seeded fixture failed e2e in CI run 49271609604, final PR CI green (run 49272084014, check and e2e, e2e required by F-017-T03); T02 #58 and T03 closed.

| | |
|---|---|
| **Issue** | NERV, bricks and openbando run axe in browser tests; Hobo has no accessibility check beyond contrast, so a missing label, a keyboard trap or a bad ARIA role would pass CI. There is no browser suite (tests run with `ng test` and `node --test` for the server), so this step also adds the runner. Evidence: [NERV practices transfer report](https://github.com/voidbrain/coordinator/blob/main/docs/reviews/2026-11-26-nerv-practices-transfer.md), inventory 13; class A item A10; missing practice M12. Owner decision 2026-11-26 in chat: "NERV practices inventory accept all" (all 22 proposals of the [report](https://github.com/voidbrain/coordinator/blob/main/docs/reviews/2026-11-26-nerv-practices-transfer.md); this record is proposal 17). |
| **Reproduce** | Read the CI workflow and the test scripts of Hobo: no axe run. Main routes: `/`, `/places`, `/trips` (the record first named only `/`; the other two came later). |
| **Check** | One axe pass per main route (`/`, `/places`, `/trips`, in light and dark) fails on serious and critical violations and reports moderate ones, proved by a seeded-violation fixture that fails first (F-017-T01); CI runs it on every PR (F-017-T02). |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-14: PR #62: axe pass (e2e/axe.spec.ts) on /, /places, /trips and the place form, light and dark; seeded fixture failed e2e in CI run 49271609604, final PR CI green (run 49272084014, check and e2e, e2e required by F-017-T03); T02 #58 and T03 closed. 2026-12-14: F-017-T01 implemented: `e2e/axe.spec.ts` runs axe on each main route and the place form with its map, light and dark, in the required e2e job; the seeded unlabeled-input fixture failed first. One real finding fixed (Leaflet attribution link contrast and underline). PR [#62](https://github.com/voidbrain/hobo/pull/62). 2026-12-14: F-017-T02 implemented: the Playwright browser suite runs in CI (e2e job, cached browser) with typecheck and format checks for e2e/; the axe pass (F-017-T01) joins that job; making it a required check is F-017-T03, an owner setting. PR [#58](https://github.com/voidbrain/hobo/pull/58). 2026-11-26: opened from the NERV practices transfer report, accepted by the owner in chat. Planning only: no code, tool or template text changed. Source to port: nerv `test/*.browser.mjs` (four use axe), bricks and openbando as second examples; the Angular template helper arrives with project-harness F-109 and is adopted by a later reconcile and is independent of this record. Next: F-017-T01. PR / evidence: [#16](https://github.com/voidbrain/hobo/pull/16) (plan); [report](https://github.com/voidbrain/coordinator/blob/main/docs/reviews/2026-11-26-nerv-practices-transfer.md); owner decision 2026-11-26

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-11-26 |
| Verification | Pending |
| Reviewed | 2026-11-27 |

</details>

---

### F-025

**Reconcile Harness 14.1.0 -> 14.2.0**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-14: PR #63 merged, green CI; check-harness matches v14.2.0.

| | |
|---|---|
| **Issue** | Harness v14.2.0 (2026-12-14) is a minor: the copied docs/agents/skills.md gains "Adopted external skills" (modern-web-guidance pinned to 1.0.4, telemetry off) and tools/behaviour.mjs a grader fix. This repository is on 14.1.0 |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update |
| **Check** | check-harness --strict matches v14.2.0; checks and CI green |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-14: PR #63 merged, green CI; check-harness matches v14.2.0. 2026-12-14: opened; first step F-025-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-14 |
| Verification | Pending |
| Reviewed | 2026-12-14 |

</details>

---

## Closed 2026-12-16

### B-006

**Trip editor drops the location of a custom start or end point**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-16: #102, #104 merged on green CI; e2e/custom-endpoint.spec.ts failing first (35f08ff); closing sweep #107, main CI green.

| | |
|---|---|
| **Issue** | A trip whose start or end point has a location but matches neither the current home nor a saved place (seen with a trip written through /api/trips; a home changed after the trip was made likely too) opens in the editor as a custom name with no location: the editor's totals leave out that leg while MCP trip_totals counts it, and saving the trip would erase the location. |
| **Reproduce** | Seen 2026-12-15 (queue OA, checking F-011-T02, invented data): a trip written through `POST /api/trips` with `from`/`to` `{ "name": "Harbour Base", "location": {…} }` and no `placeId`: the editor's Summary gave 59 km, 1 h 7 min (no leg to or from Harbour Base) while `trip_totals` gave 100.758 km, 127 min. `TripsPage.endpoint` returns `location: null` for the custom choice, so Save would also write the location away (read from the code, not run). Not tried: a home changed after the trip was made, which should reach the same custom choice. |
| **Check** | A failing test first: a stored custom endpoint with a location keeps it in the editor's legs and totals and after Save, so the app and trip_totals give the same numbers. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-16: #102, #104 merged on green CI; e2e/custom-endpoint.spec.ts failing first (35f08ff); closing sweep #107, main CI green. 2026-12-15: opened in [#102](https://github.com/voidbrain/hobo/pull/102); first step B-006-T01. 2026-12-15: B-006-T01 implemented in [#104](https://github.com/voidbrain/hobo/pull/104): `e2e/custom-endpoint.spec.ts` crosses editor, Save, store and `trip_totals`; the editor keeps a custom point's stored location while its name is unchanged.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-15 |
| Verification | Pending |
| Reviewed | 2026-12-15 |

</details>

---

### F-032

**Reconcile Harness 14.5.1 -> 14.5.2**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-16: #98 merged on green CI; closing sweep #107; check-harness --strict matched v14.5.2 (stamp now 14.8.0).

| | |
|---|---|
| **Issue** | Harness v14.5.2 (2026-12-15) is a patch released at agent speed: 15 copied tools (archive-recap, backlog-dependencies, backlog-queue, check-audits, code-map, friction, maintenance, new, overlap, reconcile-preview, task-claims, usage-launch, verification, work-items, work-usage) compared import.meta.url with argv[1] without realpath, so started through a symlinked path they printed nothing and exited 0; they now compare real paths (B-186). This repository is on 14.5.1 |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update |
| **Check** | check-harness --strict matches v14.5.2; checks and CI green |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-16: #98 merged on green CI; closing sweep #107; check-harness --strict matched v14.5.2 (stamp now 14.8.0). 2026-12-15: opened; first step F-032-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-15 |
| Verification | Pending |
| Reviewed | 2026-12-15 |

</details>

---
