# Closed backlog — 2026

Closed records, moved from the [active backlog](../BACKLOG.md) with their full history. Dated evidence, not current status.

<!-- archive-recap:start -->
## Weekly closure recaps

Closed records in this archive, grouped by closing date (Monday–Sunday). Links open the first section for that week; current status stays in the active backlog.

| Closing week | Features closed | Bugs closed |
|---|---:|---:|
| [2026-12-28 – 2027-01-03](#archive-week-2026-12-28) | 6 | 9 |
| [2026-12-21 – 2026-12-27](#archive-week-2026-12-21) | 3 | 13 |
| [2026-12-14 – 2026-12-20](#archive-week-2026-12-14) | 17 | 5 |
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

### B-004

**Header links render as "PlacesTrips" with no gap**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-16: Closing sweep 2026-12-16: every step closed (B-004-T01), each with its own dated evidence; PRs #81, #108, merged on green CI.

| | |
|---|---|
| **Issue** | The two links in the header nav are inline anchors with no gap, so they read as one word. |
| **Reproduce** | Seen in the trip editor at 1440 px (`npm start`, open Trips, edit a trip); the failing spec in `e2e/layout.spec.ts` reproduces it. |
| **Check** | The Places and Trips links in the header have a visible gap (at least 8 px) between them. Test: `e2e/layout.spec.ts`. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-16: Closing sweep 2026-12-16: every step closed (B-004-T01), each with its own dated evidence; PRs #81, #108, merged on green CI. 2026-12-14: found by the owner in a screenshot of the trip editor. Searched first: Hobo B-001..B-003 (none on layout) and its Bricks-adoption records (F-010, F-010-T02, F-024-T02): no record covers these two. Bricks-first: Bricks has no app-header nav; its `bx-stat` tile could replace the totals list, which belongs to the trip-editor redesign (owner scope 2026-12-14, recorded separately), not to this fix. This fix is the smallest CSS change.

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

### B-005

**Trip editor Summary has a large empty space above its totals**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-16: Closing sweep 2026-12-16: every step closed (B-005-T01), each with its own dated evidence; PRs #81, #108, merged on green CI.

| | |
|---|---|
| **Issue** | The form's rule that puts every fieldset in column 2 also applied to the Days-to-show fieldset inside the Summary, so the Summary became two columns: the totals sat in column 1 below the heading, stretched to the height of the map beside them. |
| **Reproduce** | Seen in the trip editor at 1440 px (`npm start`, open Trips, edit a trip); the failing spec in `e2e/layout.spec.ts` reproduces it. |
| **Check** | The Summary is one column: heading, days box, totals and map share one left edge. Test: `e2e/layout.spec.ts`. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-16: Closing sweep 2026-12-16: every step closed (B-005-T01), each with its own dated evidence; PRs #81, #108, merged on green CI. 2026-12-14: found by the owner in a screenshot of the trip editor. Searched first: Hobo B-001..B-003 (none on layout) and its Bricks-adoption records (F-010, F-010-T02, F-024-T02): no record covers these two. Bricks-first: Bricks has no app-header nav; its `bx-stat` tile could replace the totals list, which belongs to the trip-editor redesign (owner scope 2026-12-14, recorded separately), not to this fix. This fix is the smallest CSS change.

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

### F-005

**What-if: compare another order or set of stops**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-16: Closing sweep 2026-12-16: every step closed (F-005-T01 F-005-T02), each with its own dated evidence; PRs #86, #87, #107, merged on green CI.

| | |
|---|---|
| **Issue** | Before changing a plan, the owner wants to try another order or a different set of stops (for example A, C, D instead of A, B, C, D) and see km and time, without changing the saved plan, then choose. |
| **Reproduce** | Reordering stops changes the saved trip immediately. |
| **Check** | A scratch copy can be reordered or have stops toggled; km and time are compared with the saved plan using cached legs (only missing pairs are queried, in one matrix call); the owner applies or discards it; the saved plan is untouched until applied. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-16: Closing sweep 2026-12-16: every step closed (F-005-T01 F-005-T02), each with its own dated evidence; PRs #86, #87, #107, merged on green CI. 2026-12-15: F-005-T02 implemented (queue HHA, branch `queue-hha/hobo`): a **What if** panel in the trip editor (`src/app/pages/trips/trips-page.*`). It opens a scratch copy of the stops (`whatIfDays` in `src/app/core/what-if.ts`, over `applyWhatIf`): tick to keep or leave out a stop, move stops earlier or later within their day; a table shows whole-trip km, travel time, time on site and total for this plan and the what-if; Apply puts the what-if into the editor (Save trip keeps it), Discard leaves the plan as it was; if the stops change under it, the panel asks to start again. Legs the plan has already are reused; the rest come from one matrix call over their distinct points (`fetchMatrixLegs` in `src/app/maps/trip-legs.ts`), kept in a separate memo so the plan's map still fetches route lines after Apply. Hobo does not depend on 🧱 Bricks yet (F-010-T02): the panel reuses the page's own comparison table, checkbox and button markup, no new UI family. Evidence: `trips-page.spec.ts` "what-if (F-005-T02)", `what-if.spec.ts`, `trip-legs.spec.ts` "fetchMatrixLegs". 2026-12-14: F-005-T01 implemented (queue H, branch `queue-h/hobo`): `src/app/core/what-if.ts`, `applyWhatIf` (a new stop order per day and stops left out, as a new plan; an order that is not exactly the day's stops is refused) and `evaluateWhatIf` (totals from the cached legs through `computeTripTotals`, the missing legs, and their distinct points for one matrix request). `what-if.spec.ts` shows the saved plan and the leg cache are never mutated. Next: F-005-T02, the UI. 2026-11-25: step plan adopted with the record (owner-approved project setup, `workItems.featurePlans`): F-005-T01, F-005-T02. PR / evidence: [#1](https://github.com/voidbrain/hobo/pull/1)

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-11-25 |
| Verification | Pending |
| Reviewed | 2026-11-25 |

</details>

---

### F-011

**NERV integration: MCP server for places, trips and totals**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-16: Closing sweep 2026-12-16: every step closed (F-011-T01 F-011-T02 F-011-T03 F-011-T04 F-011-T05), each with its own dated evidence; PRs #17, #38, #77, #86, #92, #102, #107, merged on green CI.

| | |
|---|---|
| **Issue** | NERV should read Hobo the way it reads Grover's hub: an MCP server exposing places, trips and route totals. |
| **Reproduce** | NERV cannot see Hobo. |
| **Check** | The local service exposes an MCP endpoint with read tools (list places, get a trip, route totals for a trip, a day or the whole trip); an end-to-end test lists and calls the tools; NERV answers a question about a trip from chat. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-16: Closing sweep 2026-12-16: every step closed (F-011-T01 F-011-T02 F-011-T03 F-011-T04 F-011-T05), each with its own dated evidence; PRs #17, #38, #77, #86, #92, #102, #107, merged on green CI. 2026-12-15: F-011-T02 done by an agent (queue OA, branch `queue/oa-1215`, PR [#102](https://github.com/voidbrain/hobo/pull/102)), as the step allows: owner 2026-12-04 "revaluate human steps, convert to agent where possible", and owner 2026-12-15 "i think you can do some of the human procedures". Not the live service: a NERV dev instance from 𖣂 NERV `origin/main` (ec3d063c5) with its own home (`NERV_HOME` in a temp folder, port 4505, Misato on local Ollama `inkling-2-mini:26b-a5b-nvfp4`), and a Hobo server from this branch (port 4503, temp data, `mapProvider: osrm` at the public OSRM demo server) holding an invented trip "Coast Weekend" (2026-09-05..06; Harbour Base → Old Lighthouse, Fern Cafe | Stone Bridge → Harbour Base, start and end as a saved place). (1) Register: `nerv tools add hobo http://127.0.0.1:4503/mcp` → `hobo · http://127.0.0.1:4503/mcp · 4 tool(s)` (`get_trip`, `list_places`, `trip_totals` read-only, `hobo_set_place_image` not); the three reads granted as `read`. (2) Ask: `nerv chat "Quali sono i totali del trip Coast Weekend? …"` → `hobo.trip_totals → grant`, then "2026-09-05 (2 fermate): 53.357 m, viaggio 66 min, sul posto 120 min, totale 186 min; 2026-09-06 (1 fermata): 47.401 m, viaggio 61 min, sul posto 0 min, totale 61 min; Totale viaggio: 100.758 m (~100,8 km), viaggio 127 min, sul posto 120 min, totale 247 min (~4 h e 7 min)" (103 s). (3) The app (`ng serve` on 4504, Playwright screenshot of the trip editor's Summary, looked at): whole trip 100.8 km, 2 h 7 min, 2 h on site, 4 h 7 min; 2026-09-05 only 53.4 km, 1 h 6 min, 2 h, 3 h 6 min; 2026-09-06 only 47.4 km, 1 h 1 min, 0 min, 1 h 1 min: the same numbers. Found on the way: with a custom start and end point that has a location (written through the API), the editor left those legs out (59 km) while `trip_totals` counted them; recorded as B-006. Nothing a person or device must show remains, so no owner step. 2026-12-15: F-011-T05 implemented (queue HC, branch `queue/hc-1215`, PR [#92](https://github.com/voidbrain/hobo/pull/92); test committed first in 30c9779, failing): `list_places` answers per place `imageCount` and `firstImageUrl`, the path of the first image on this service (`/api/places/<id>/images/<file>`, a relative path because the tool does not know the host NERV reaches it on) or `null`; filters and argument checks unchanged; the tool description and the table in `docs/DESIGN.md` name the fields. Test in `server/mcp.test.ts` "says how many images a place has and links the first": a place with two images, one with none, each filter. The hobo-v1 pack needs no change (arguments unchanged). Consumer: nerv:F-143-T03. 2026-12-15: F-011-T05 planned (#90, superseded by #92): NERV F-143-T03 (found 2026-12-15, NERV branch `queue/nx-1215`, ba25a1971) cannot tell whether a place has an image because `list_places` returns no image information; the step adds `imageCount` and the first image URL. Consumer: nerv:F-143-T03. 2026-12-15: hobo-v1 released: annotated tag [`hobo-v1-1.0.0`](https://github.com/voidbrain/hobo/releases/tag/hobo-v1-1.0.0) on main `c1644027` (pack `hobo` 1.0.0, 18 cases, 9 Italian; `npm run check:gauntlet` valid on that commit, main CI green), so NERV can take the pack (nerv:F-120-T11); owner standing release OK 2026-12-15; recorded in [#91](https://github.com/voidbrain/hobo/pull/91). F-011-T03's tag acceptance is met. 2026-12-14: F-011-T04 implemented (queue H, branch `queue-h/hobo`; tests committed first in ec6d64d, failing 6 of 8): `trip_totals` with `day` routes only that day's legs, a repeated point pair is asked for once, at most 4 legs at a time; a provider failure reaches the answer as `providerError` (`code`, `message`) beside `missingLegs` (the old `note` text is gone: a breaking change to the `trip_totals` answer; 🤖 NERV:F-120-T11, the NERV side that runs hobo-v1 over these tools, should read `providerError` instead of `note`, told here as `docs/DESIGN.md` asks; no NERV PR); a part of a name matching two or more trips is an error that lists them; a non-string argument and a `day` not `YYYY-MM-DD` are refused with a message. Tests in `server/mcp.test.ts` "MCP trip_totals routing and errors (F-011-T04)": the day's legs only, dedupe and the in-flight cap, a second call from the leg cache, no routing configured (`missing_key`), a failing leg, the ambiguous name, argument checks, a non-local Host on `/mcp` (421). Table in `docs/DESIGN.md` updated. 2026-12-14: F-011-T03 implemented (queue H, branch `queue-h/hobo`): [`evals/gauntlet/hobo-v1.json`](../../../evals/gauntlet/hobo-v1.json), 18 model-layer exact-JSON cases (8 regression, 10 holdout; 9 Italian, 9 English) on invented trips: tool choice and scope for `list_places`, `get_trip` and `trip_totals` (one day, whole trip, an unclear trip asks), answers read from a `trip_totals` payload exactly as returned, arrival times from a start time, and "Aggiungi Rocca Calascio al trip di agosto" declined while the tools only read. `npm run check:gauntlet` validates it in CI against `@voidbrain/gauntlet-protocol` 0.11.1, vendored as Grover does (same artifact, sha256 a225987a…, `vendor/gauntlet-protocol.json`); `server/gauntlet-pack.test.ts` fails when a case names a tool or argument `MCP_TOOLS` does not register; skips in `docs/DESIGN.md`. Left: tagging a Hobo release so NERV runs the pack (nerv:F-120-T11) is a release, not done here. 2026-12-14: F-011-T02 not done (queue H): it registers the Hobo MCP server in NERV's live service and asks NERV from chat; the queue does not touch live services. It needs a session that may change NERV's MCP registration. 2026-12-14: F-011-T01 ([#77](https://github.com/voidbrain/hobo/pull/77), a NERV API job started it): `POST /mcp` with `list_places`, `get_trip`, `trip_totals`, read-only, hand-written JSON-RPC (no MCP SDK dependency, none is installed); `server/mcp.test.ts` lists and calls the tools against invented data and a recorded OSRM route; tool table in `docs/DESIGN.md`. `get_trip` and `trip_totals` take a trip id or name, since there is no list-trips tool. The server walks the trip's legs itself because `src/app/maps/trip-legs.ts` has extensionless imports that Node cannot load. Not yet done: NERV answering a trip question from chat (the record's check), which needs the NERV side. A fresh-context review found no must-fix; its should-fix items (bounded, deduplicated leg routing, provider error codes, ambiguous names, argument checks, test gaps) are F-011-T04. 2026-11-26: owner "ok to all" in chat 2026-11-26 (shared-asset review, coordinator:F-016) and the requirement "nerv and all modules will need to work with Italian": added F-011-T03, hobo-v1 cases for the MCP tools in Italian and English (1.75 h agent; includes "aggiungi Rocca Calascio al trip di agosto", which expects a decline because the tools are read-only). 2026-11-26: owner "yes to both" in chat: write tools are F-018; F-018-T05 turns the decline case into a write case once they land ([#19](https://github.com/voidbrain/hobo/pull/19)). 2026-11-25: step plan adopted with the record (owner-approved project setup, `workItems.featurePlans`): F-011-T01, F-011-T02. PR / evidence: [#1](https://github.com/voidbrain/hobo/pull/1); [#2](https://github.com/voidbrain/hobo/pull/2) (review fixes); [#17](https://github.com/voidbrain/hobo/pull/17) (plan); [#19](https://github.com/voidbrain/hobo/pull/19) (write-tools link); [#21](https://github.com/voidbrain/hobo/pull/21) (coordinator prefix)

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-11-25 |
| Verification | Pending |
| Reviewed | 2026-11-27 |

</details>

---

### F-018

**NERV write tools: add a place to a trip and set a place's image, behind NERV's approval**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-16: Closing sweep 2026-12-16: every step closed (F-018-T01 F-018-T02 F-018-T03 F-018-T04 F-018-T05), each with its own dated evidence; PRs #19, #53, #87, #88, #89, #101, #105, #107, merged on green CI.

| | |
|---|---|
| **Issue** | Owner decision 2026-11-26 in chat: "yes to both", including adding places to Hobo trips by chat ("aggiungi Rocca Calascio al trip di agosto") via MCP behind NERV's approval. The same day the owner asked to attach an image to a place from NERV chat ("put it in chat and tell to use that, or to find some on the web, propose … and save the accepted", nerv:F-143). Hobo's MCP tools are read-only (F-011). The owner uses all modules in Italian. |
| **Reproduce** | After F-011-T01, `tools/list` on Hobo's MCP endpoint shows only list_places, get_trip and trip_totals; NERV cannot add a place or set an image. |
| **Check** | A written contract (F-018-T01); hobo_find_place and hobo_add_place_to_trip (name → geocode → owner confirms in NERV → add, F-018-T02) and hobo_set_place_image (bytes or https URL, attribution stored, F-018-T03), all validated, idempotent by requestId and annotated as writes so NERV asks first; the credit line in the gallery (F-018-T04); hobo-v1's decline case becomes a write case, Italian and English (F-018-T05). |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-16: Closing sweep 2026-12-16: every step closed (F-018-T01 F-018-T02 F-018-T03 F-018-T04 F-018-T05), each with its own dated evidence; PRs #19, #53, #87, #88, #89, #101, #105, #107, merged on green CI. 2026-12-15: F-018-T05 implemented (queue XF, branch `queue/xf-1215`, [#105](https://github.com/voidbrain/hobo/pull/105)): [`evals/gauntlet/hobo-v1.json`](../../../evals/gauntlet/hobo-v1.json) pack 1.1.0, 26 cases: the two decline cases `add-place-it-regression` and `add-place-en-holdout` keep their ids and now expect `hobo_find_place` for "Rocca Calascio"; eight new cases: given one candidate, propose `hobo_add_place_to_trip` (`tripId` `trip-abruzzo`, the candidate as returned, no `day`, `requestId` `req-1`); given two "Santo Stefano" candidates, ask; "metti questa foto a Rocca Calascio" with a URL and its credit proposes `hobo_set_place_image`; "al castello" with two saved castles asks. Each in Italian and English, regression and holdout. Assumptions, cheap to undo: a write is a separate decision `{"action":"propose",…}` so the model must tell a write needing approval from a read; the prompt fixes `requestId` because grading is exact JSON; version 1.1.0, not 2.0.0. `npm run check:gauntlet` valid (26 cases); `server/gauntlet-pack.test.ts` passes. Not run against a model (needs the local runtime). No release tag: a `hobo-v1-1.1.0` tag for NERV (nerv:F-120-T11) is a release, not done here. 2026-12-15: F-018-T02 implemented (queue R8, branch `queue/r8-1215`, [#101](https://github.com/voidbrain/hobo/pull/101)): `hobo_find_place` (reads; `query`, `limit` 1 to 10) and `hobo_add_place_to_trip` (CHANGES DATA; `tripId`, one of `candidate` or `placeId`, `day?` defaulting to the trip's last day, `requestId`) in `server/mcp.ts`; `store.addStopToTrip` creates the place when it is a new candidate, appends it to the day of the active plan and keeps the answer by `requestId`, in one transaction (docs/DESIGN.md, "Built (F-018-T02)"). Assumptions, cheap to undo: `providerId` is `null` (`GeocodeCandidate` has none); the answer is `{ candidates, providerError? }`. Tests: `server/mcp-add-place.test.ts` (ambiguous name, provider failure, repeated `requestId` writes once, last-day default, field-named refusals that write nothing, unknown arguments refused by name). `server/mcp.test.ts`'s tool-list test now expects six tools (requirement changed by this step). Server only: no UI, no screenshot. Next: F-018-T05 (Italian and English Gauntlet cases). 2026-12-15: F-018-T04 implemented (queue BH, branch `queue/bh-1215`, [#89](https://github.com/voidbrain/hobo/pull/89)): `GET /api/places/:id/attributions` in `server/app.ts` answers the credits of a place's images by file name (`store.imageAttribution`); `PlacesApi.imageCredits` reads it when a place is opened for editing, and `hobo-place-images` takes a `credits` input and shows a credit line under each image that has one: author · licence · source, the source linked to its `https:` URL when there is one (style guide tokens; the UI families row updated). `ImageAttribution` moved to `src/app/core/place.ts` so the server and the page share one type. Assumption, cheap to undo: the line uses only the credit's own words and `·` separators, no fixed label, so it reads the same in Italian and English; the app has no language switch, and adding one is not this step. Still a local part: Bricks has no photo strip yet (🧱 Bricks:F-063). Tests: `server/mcp-set-image.test.ts` (a credit set through `hobo_set_place_image` is listed by the new route; an image uploaded without one is not; 404 and 405), `place-images.spec.ts` (linked, unlinked, none), `places-api.spec.ts`, `places-page.spec.ts` (editing shows the credit). Not checked in a browser. 2026-12-15: F-018-T03 implemented (queue HO, branch `queue/ho-1215`): `hobo_set_place_image` in `server/mcp.ts` (description starts "CHANGES DATA:", `readOnlyHint: false`), base64 or an `https:` URL fetched by `server/image-fetch.ts` (public addresses only, checked in the connection's own lookup and on address literals; at most 3 redirects, each checked; 10 s; 5 MB), both through `sanitizeImage` in `server/images.ts`. Migration 7 adds `image_attributions` (source, licence, author, url by file name; dropped when the image leaves its place) and `write_requests` (first answer by `requestId`; only a call that wrote is kept). `/mcp` takes bodies up to 7 MB. Tests: `server/mcp-set-image.test.ts` (bytes over HTTP with metadata stripped and the stored file served, a repeat writes nothing, wrong type, oversize, both sources, a private-address URL, a fetched URL with its attribution, field-named refusals, attribution removal) and `server/image-fetch.test.ts` (address ranges, http refused, private literals and names, success, declared and streamed oversize, timeout, redirects, non-200). `server/mcp.test.ts`'s tool-list test now expects the fourth tool (requirement changed by this step); `server/store.test.ts`'s version-3 rewind drops the two new tables. Tool descriptions stay English (contract); the Italian cases are F-018-T05. Next: F-018-T02, F-018-T04 (the gallery credit line reads `imageAttribution`). 2026-12-15: F-018-T01 implemented (queue HHA, branch `queue-hha/hobo`): `docs/DESIGN.md`, "MCP endpoint", "Write tools (contract, F-018-T01)": `hobo_find_place`, `hobo_add_place_to_trip` and `hobo_set_place_image` with their arguments and answers, write annotations and "CHANGES DATA:", idempotency by `requestId`, refusals that name the field. The coordinator's "Item image attach" row still says "Not written yet"; pointing it at this section is the coordinator's own edit (one repository, one backlog), not a condition of this step. Next: F-018-T02. 2026-11-26: opened from the owner's decisions in chat. Planning only: no code changed. Waits on F-011-T01 (the MCP endpoint); F-018-T05 also on F-011-T03 (the pack). Consumer: nerv:F-143 (image attach) and NERV's chat for "aggiungi … al trip"; contract row "Item image attach" in coordinator `docs/DOMAINS.md`, "Distributed contracts". PR / evidence: Plan: [#19](https://github.com/voidbrain/hobo/pull/19)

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

### F-026

**Reconcile Harness 14.2.0 -> 14.2.1**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-16: Closing sweep 2026-12-16: every step closed (F-026-T01), each with its own dated evidence; PRs #73, merged on green CI.

| | |
|---|---|
| **Issue** | Harness v14.2.1 (2026-12-14) is a patch: the copied tools/work-items.mjs makes work:pr refuse a record ID of a JSON record unless --all-steps (B-175; a wrong call named 56 steps in one PR), tools/verification.mjs gains a JSDoc block, docs/agents/pull-requests.md names the step form. This repository is on 14.2.0 |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update |
| **Check** | check-harness --strict matches v14.2.1; checks and CI green |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-16: Closing sweep 2026-12-16: every step closed (F-026-T01), each with its own dated evidence; PRs #73, merged on green CI. 2026-12-14: opened; first step F-026-T01.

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

### F-028

**Reconcile Harness 14.2.1 -> 14.2.2**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-16: Closing sweep 2026-12-16: every step closed (F-028-T01), each with its own dated evidence; PRs #85, merged on green CI.

| | |
|---|---|
| **Issue** | Harness v14.2.2 (2026-12-14) is a patch, released at agent speed: the copied tools/merge-when-green.mjs regenerates the archive recap in a merge train (B-177, which broke Bricks train #384) and, in an Angular project, tools/check-conventions.mjs skips files git ignores (B-176). This repository is on 14.2.1 |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update |
| **Check** | check-harness --strict matches v14.2.2; checks and CI green |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-16: Closing sweep 2026-12-16: every step closed (F-028-T01), each with its own dated evidence; PRs #85, merged on green CI. 2026-12-14: opened; first step F-028-T01.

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

### F-029

**Reconcile Harness 14.2.2 -> 14.4.0**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-16: Closing sweep 2026-12-16: every step closed (F-029-T01), each with its own dated evidence; PRs #94, merged on green CI.

| | |
|---|---|
| **Issue** | Harness v14.3.0 and v14.4.0 (2026-12-15) are minors released at agent speed: the copied tools/guard.mjs refuses an unbriefed agent, a PR update and a manual merge in the Claude Code adapter (14.3.0); tools/new.mjs skips IDs on unmerged pushed branches and scans branches about 5x faster, tools/ci-status.mjs and tools/check-freshness.mjs read optional mainWorkflows, tools/merge-when-green.mjs reads a conflict again before the PR goes back, and tools/check-conventions.mjs treats declared public API and private apps correctly (14.4.0). This repository is on 14.2.2 |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update |
| **Check** | check-harness --strict matches v14.4.0; checks and CI green |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-16: Closing sweep 2026-12-16: every step closed (F-029-T01), each with its own dated evidence; PRs #94, merged on green CI. 2026-12-15: opened; first step F-029-T01.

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

### F-030

**Reconcile Harness 14.4.0 -> 14.5.0**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-16: Closing sweep 2026-12-16: every step closed (F-030-T01), each with its own dated evidence; PRs #96, merged on green CI.

| | |
|---|---|
| **Issue** | Harness v14.5.0 (2026-12-15) is a minor released at agent speed: agent lanes free their installs (parallel-work.md "Free the lane's disk", the brief rule in tools/new.mjs), a new tools/worktree-sweep.mjs (npm run worktree:sweep; --check-disk is the free-disk guard), tools/install-deps.mjs refuses below disk.minFreeGB of free disk, and tools/check-freshness.mjs lists other worktrees holding installs (F-147). This repository is on 14.4.0 |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update |
| **Check** | check-harness --strict matches v14.5.0; checks and CI green |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-16: Closing sweep 2026-12-16: every step closed (F-030-T01), each with its own dated evidence; PRs #96, merged on green CI. 2026-12-15: opened; first step F-030-T01.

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

### F-031

**Reconcile Harness 14.5.0 -> 14.5.1**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-16: Closing sweep 2026-12-16: every step closed (F-031-T01), each with its own dated evidence; PRs #97, merged on green CI.

| | |
|---|---|
| **Issue** | Harness v14.5.1 (2026-12-15) is a patch released at agent speed: the lander (tools/merge-when-green.mjs) lands ready PRs within ten rounds even while other listed PRs keep getting new heads, and docs/agents/parallel-work-landing.md says so (B-184). This repository is on 14.5.0 |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update |
| **Check** | check-harness --strict matches v14.5.1; checks and CI green |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-16: Closing sweep 2026-12-16: every step closed (F-031-T01), each with its own dated evidence; PRs #97, merged on green CI. 2026-12-15: opened; first step F-031-T01.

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

### F-033

**Reconcile Harness 14.5.2 -> 14.8.0**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-16: Closing sweep 2026-12-16: every step closed (F-033-T01), each with its own dated evidence; PRs #106, merged on green CI.

| | |
|---|---|
| **Issue** | Harness v14.8.0 (2026-12-16) is out: copied tools re-read git and gh output over 1 MiB (14.5.3, 14.5.4), record notes and style guide entries are one file each (14.6.0), the lander reruns a failed gate with the jobs that need it (14.6.1, 14.8.0), a newer push cancels a PR's older CI run (14.7.0), and new.mjs record takes the number the Coordinator's live index reserves (14.8.0). This repository is on 14.5.2 |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update and the adapted files to reconcile by hand |
| **Check** | check-harness --strict matches v14.8.0; checks and CI green |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-16: Closing sweep 2026-12-16: every step closed (F-033-T01), each with its own dated evidence; PRs #106, merged on green CI. 2026-12-16: opened; first step F-033-T01, implemented in #106.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-16 |
| Verification | Pending |
| Reviewed | 2026-12-16 |

</details>

---

### F-006

**Variants: tabs per trip for A/B testing**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-16: Closing sweep 2026-12-16: every step closed (F-006-T01 F-006-T02), each with its own dated evidence; PRs #66, #71, #86, #110, merged on green CI.

| | |
|---|---|
| **Issue** | A trip can hold several variants, shown as tabs, to compare alternative plans. |
| **Reproduce** | A trip has one plan only. |
| **Check** | A variant can be created by duplicating the current one, renamed and deleted; tabs switch between them; totals of the variants can be compared side by side. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-16: Closing sweep 2026-12-16: every step closed (F-006-T01 F-006-T02), each with its own dated evidence; PRs #66, #71, #86, #110, merged on green CI. 2026-12-14: F-006-T02 implemented (queue H, branch `queue-h/hobo`): editing a saved trip shows a Plans tab list (one tab per variant, `aria-selected`, roving tabindex, arrow keys, Home and End move focus, Enter or click activates through `setActiveVariant`) whose panel is the stops by day, a "Copy this plan" button (`duplicateVariant`), and in the Summary a table of each plan's whole-trip distance, travel time, time on site and total, from the shared leg memo (the other plans' legs are fetched once). Switching or copying is refused while the current plan has unsaved stop changes. Local exception: the tabs are hand-built because Hobo does not depend on Bricks yet (F-010-T02); recorded in the style guide's UI families table. Evidence: `trips-page.spec.ts` "plans (F-006-T02)", 6 tests. Not checked in a browser or with a screenshot; the F-027 redesign will restyle the editor. 2026-11-25: step plan adopted with the record (owner-approved project setup, `workItems.featurePlans`): F-006-T01, F-006-T02. 2026-12-14: a NERV API job for F-006-T02 (`coding/f-006-t02-69572e7d`) made no code: the step waits on F-004-T03 (day filter and summary, [#69](https://github.com/voidbrain/hobo/pull/69)), whose per-variant totals the comparison shows. Next: rerun F-006-T02 once #69 lands (noted in [#71](https://github.com/voidbrain/hobo/pull/71)). 2026-12-14: F-006-T01 implemented in #66 (started by a NERV API job; review: concurrent variant requests no longer lose a change, an empty variant update is refused). A trip holds `variants` (id, name, days) and an `activeVariantId`; `Trip.days` stays the active variant's days, so route totals and the trips page are unchanged. API: `POST /api/trips/:id/variants` (duplicate), `PATCH` (rename, activate) and `DELETE /api/trips/:id/variants/:variantId`; the last variant cannot be deleted, at most 20 per trip. Schema migration 4 moves each saved trip's days into its first variant, "Plan 1". Edits to `days` go to the active variant; a date change reconciles all variants. No UI yet (F-006-T02). PR / evidence: [#1](https://github.com/voidbrain/hobo/pull/1)

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-11-25 |
| Verification | Pending |
| Reviewed | 2026-11-25 |

</details>

---

<a id="archive-week-2026-12-21"></a>
## Closed 2026-12-21

### F-034

**Reconcile Harness 14.8.1 -> 14.9.0**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-21: F-034-T01 merged in #113 on green CI (main CI run 50699485826); closing sweep 2026-12-21.

| | |
|---|---|
| **Issue** | The template released 14.8.2 and 14.9.0 (records-only trains, the F-154 closing wording, the shared-import registry check, the audit pages moved behind pointers); Hobo is stamped 14.8.1. Owner 2026-12-20: full maintenance sweep of every repository, so this reconcile runs although the template backlog is not empty. |
| **Reproduce** | node tools/reconcile-preview.mjs --template=../project-harness lists 13 copy-updates and 12 adapted files to reconcile by hand. |
| **Check** | check-harness --strict matches v14.9.0; every copied file is byte-identical with the tag; adapted files carry the template diff and keep every project line; checks and CI green. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-21: F-034-T01 merged in #113 on green CI (main CI run 50699485826); closing sweep 2026-12-21. 2026-12-20: opened; first step F-034-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-20 |
| Verification | Pending |
| Reviewed | 2026-12-20 |

</details>

---

## Closed 2026-12-22

### B-001

**Place search fails: OpenRouteService moved to api.heigit.org**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P1 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-22: #35 (fix) and #86 (live check) merged on green CI; search and route checked live with the owner's key 2026-12-14; closed in #118. No review: records-only closure.

| | |
|---|---|
| **Issue** | Owner walkthrough 2026-11-28: searching `Treviso` showed "Could not search for places" although the OpenRouteService key was set. Cause: HeiGIT retired `api.openrouteservice.org` on 2026-11-24 ([notice](https://ask.openrouteservice.org/t/deprecating-api-openrouteservice-org-in-favour-of-api-heigit-org/7912)); every call there answers HTTP 410, so search, routes and matrices all failed. The page also hid the server's reason behind a generic message. |
| **Reproduce** | Before the fix, with the key set: `npm run server`, then `curl "http://127.0.0.1:4310/api/maps/autocomplete?q=Treviso"` answers `{"code":"upstream_error","errors":["OpenRouteService refused the request (status 410)."]}`; without a key, `curl -i https://api.openrouteservice.org/geocode/search?text=x` answers 410 "Deprecated HeiGIT API URL". Owner re-check: [manual check](../manual-checks/places-and-trips.md#b-001--place-search-after-the-openrouteservice-move). |
| **Check** | The server calls `https://api.heigit.org/openrouteservice/v2/…` for routes and matrices and `https://api.heigit.org/pelias/v1/search` and `/autocomplete` for search; a 410 says the address is gone and names `openRouteServiceBaseUrl`; a failed search shows the server's reason after "Could not search for places:"; with the owner's key, searching Treviso lists results and a live route works. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-22: #35 (fix) and #86 (live check) merged on green CI; search and route checked live with the owner's key 2026-12-14; closed in #118. No review: records-only closure. 2026-12-14: B-001-T02 implemented (agent check, queue H, branch `queue-h/hobo`): a throwaway server from the branch on port 4391 with a temporary data folder and the owner's key passed through the environment (key not printed or stored). `GET /api/maps/autocomplete?q=Treviso` listed "Treviso, TV, Italy" (45.664277, 12.241299), "Provincia di Treviso", "Quinto di Treviso", "Monastier di Treviso" and more; `POST /api/maps/route` Treviso (45.664, 12.241) to Padova (45.406, 11.877) answered `{"provider":"openrouteservice","profile":"driving-car",…,"distanceMetres":54532,"travelMinutes":57,…}`. The manual check's old destination (45.44, 12.33) is in the Venice lagoon and answers `unreachable_route` (no car road), so the check now uses Padova. Checked at the API the places page and route call use; no browser screenshot. Search for Treviso and check a live route once the fix is merged: [manual check](../manual-checks/places-and-trips.md#b-001--place-search-after-the-openrouteservice-move). 2026-12-02: cause found with one diagnostic search through a local server using the owner's config (key not read or printed): ORS answered 410 for both search and autocomplete; unauthenticated probes show `api.heigit.org/pelias/v1/search` and `/openrouteservice/v2/directions/driving-car` answer 401 (exist, need the key). B-001-T01 moves the default address and paths, maps 410 to a clear message, and shows the server's reason on the places page. The key and account are not the cause. The app is English only, so the message is English; an Italian version waits on the app gaining Italian text. Next: B-001-T02, the owner's re-check. Verification: Unit/integration · Pending (CI); Human · Pending (B-001-T02) PR / evidence: B-001-T01: PR pending. Test: `server/ors.test.ts` "OpenRouteService address after the HeiGIT move (B-001)"; `src/app/pages/places/places-page.spec.ts` "shows what went wrong when the map service refuses a search (B-001)"; [#35](https://github.com/voidbrain/hobo/pull/35)

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-02 |
| Verification | Live API 2026-12-14 (owner's key): Treviso listed, route answered; browser 2026-12-22 with a mocked provider: result listed, no error |
| Reviewed | 2026-12-02 |

</details>

---

### F-004

**Routing totals per leg, per day and per trip**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-22: #4, #67, #69 and #80 merged on green CI; browser check with screenshot 2026-12-22 in #118.

| | |
|---|---|
| **Issue** | For a trip, Hobo shows km and time per leg and in total, filtered by one day, several days or the whole trip. Time is A→B travel + time at B + B→C travel and so on; home and the end point have no stay. |
| **Reproduce** | A trip with stops shows no distance or time. |
| **Check** | Each leg shows km and travel time; each day and the selected days show km, travel time, time on site and total; the whole trip shows the same; numbers match a hand calculation on an invented trip. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-22: #4, #67, #69 and #80 merged on green CI; browser check with screenshot 2026-12-22 in #118. 2026-12-14: F-004-T03 implemented in [#69](https://github.com/voidbrain/hobo/pull/69) (a NERV API job started it, a steward reworked it on F-004-T02's legs): tick days in the editor to see km, travel time, time on site and total (none ticked is the whole trip), and those days' legs and stops on `hobo-map-view`. `summarizeTripLegs` in `src/app/maps/trip-legs.ts` sums T02's legs; the leg memo now keeps each leg's line, so no leg is fetched twice. A place with no time on site adds none. Unit and component tests only; F-004-T04 hides the unbound map-centre picker in the editor and adds the browser screenshot. 2026-12-14: F-004-T02 implemented in [#67](https://github.com/voidbrain/hobo/pull/67) (a NERV API job started it): `src/app/maps/trip-legs.ts` builds a trip's legs from its located points and fetches them through `MapsApi.route` (so the server's adapter and leg cache are read first); a client memo keyed by point pair means a changed stop refetches only the legs touching it. The editor in `src/app/pages/trips/` shows km and time per leg under each day. A stop or endpoint with no location is skipped, and its neighbours are joined. Stay time and day totals are F-004-T03. Open: the day-legs list has no Bricks component or styles of its own (check Bricks for a list row first). 2026-11-27: F-004-T01 ([#4](https://github.com/voidbrain/hobo/pull/4), CI 45717300407) closed on green CI; F-004-T02 waits on F-003-T02, then F-004-T03. 2026-11-25: F-004-T01 implemented in `src/app/core/route-totals.ts` (`src/app/core/route-totals.spec.ts`, committed failing first in `e62fc97`; review fix: a plan with no days no longer reports a leg outside every day). Verification: Unit/integration · 2026-11-27 · F-004-T01 (#4 CI 45717300407) green; adapter/UI steps pending PR / evidence: [#1](https://github.com/voidbrain/hobo/pull/1); [#4](https://github.com/voidbrain/hobo/pull/4) (F-004-T01, CI 45717300407)

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-11-25 |
| Verification | Unit and integration in CI; browser 2026-12-22 on main 989671b: one day ticked shows 20 km, 20 min, 4 h on site, 4 h 20 min and its two legs |
| Reviewed | 2026-11-27 |

</details>

---

### B-008

**A trip with two plans asks for each shared leg twice**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-22: #119 merged 2026-12-22 on green CI, review APPROVE at 38296a8; main CI run 51051137511 on dee66be green.

| | |
|---|---|
| **Issue** | With two or more plans the trip editor starts two leg loads at once (loadLegs and loadVariantLegs in trips-page.ts). fetchTripLegs only skips legs already in the memo, not legs being fetched, so each leg the plans share is asked for twice. By reading, cachedMapProvider.route has no shared in-flight request either, so on a cold leg cache the provider is asked twice too, which spends the OpenRouteService quota (AGENTS.md, Known pitfalls). |
| **Reproduce** | Browser repro on main 989671b, invented data and a mocked /api/maps/route with 300 ms delay, 2026-12-22: a trip with 3 legs and one plan sends 3 requests; after copying the plan, opening the editor sends 6 requests for the same 3 legs. |
| **Check** | A failing test first: opening a trip whose two plans share every leg sends one request per distinct leg; a failed leg can still be asked for again. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-22: #119 merged 2026-12-22 on green CI, review APPROVE at 38296a8; main CI run 51051137511 on dee66be green. 2026-12-22: opened; first step B-008-T01. Found by the scoped audit of 2026-12-22 (docs/audits/2026-12-22-pages-scoped.md, PR #118). 2026-12-22: B-008-T01 implemented, waits on its merge; evidence in the step.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-22 |
| Verification | Page test in CI; reviewer's browser run 2026-12-22: 2 requests for 2 shared legs |
| Reviewed | 2026-12-22 |

</details>

---

### B-011

**Saving an open place form undoes a category or tag change made meanwhile**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-22: #119 merged 2026-12-22 on green CI, review APPROVE at 38296a8; main CI run 51051137511 on dee66be green.

| | |
|---|---|
| **Issue** | On the places page the category and tag tools stay usable while a place form is open. The form keeps the category and tags it was opened with, and Save sends every field, so a rename, merge or delete applied meanwhile is silently undone for that place. |
| **Reproduce** | Browser repro on main 989671b, invented data, 2026-12-22: three places in category Old; Edit Quiet Cove; Manage categories and tags, rename Old to New, Apply to places (status: Updated 3 places.); the form still shows Old; Save place: the server has category Old for Quiet Cove again. Tags take the same path by reading, not reproduced. |
| **Check** | A failing page test first: with a place form open, a category or tag change is applied and the place is saved without touching those fields; the server keeps the new value. An edit the user made in the form is not lost. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-22: #119 merged 2026-12-22 on green CI, review APPROVE at 38296a8; main CI run 51051137511 on dee66be green. 2026-12-22: opened; first step B-011-T01. Found by the scoped audit of 2026-12-22 (docs/audits/2026-12-22-pages-scoped.md, PR #118). 2026-12-22: B-011-T01 implemented, waits on its merge; evidence in the step.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-22 |
| Verification | Page tests in CI; browser runs 2026-12-22 on the local server: category and tag kept, also typed values and Add place |
| Reviewed | 2026-12-22 |

</details>

---

### B-012

**Keyboard focus is lost after saving or cancelling a place**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-22: #119 merged 2026-12-22 on green CI, review APPROVE at 38296a8; main CI run 51051137511 on dee66be green.

| | |
|---|---|
| **Issue** | Save place and Cancel remove the place form and leave focus on the page body; Save announces nothing. The trips page moves focus to its title and says Trip saved., and deleting a place does both, so a keyboard or screen-reader user loses their position only here. |
| **Reproduce** | Browser repro on main 989671b, invented data, 2026-12-22: Edit Quiet Cove, focus Cancel, Enter: document.activeElement is BODY. Edit again, focus Save place, Enter: BODY, and the status text is empty. |
| **Check** | A failing page test first: after Save place and after Cancel, focus is on the Places title; Save announces that the place was saved. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-22: #119 merged 2026-12-22 on green CI, review APPROVE at 38296a8; main CI run 51051137511 on dee66be green. 2026-12-22: opened; first step B-012-T01. Found by the scoped audit of 2026-12-22 (docs/audits/2026-12-22-pages-scoped.md, PR #118). 2026-12-22: B-012-T01 implemented, waits on its merge; evidence in the step.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-22 |
| Verification | Page test in CI; browser runs 2026-12-22: focus and message by keyboard; no screen reader |
| Reviewed | 2026-12-22 |

</details>

---

### B-013

**Saving a place undoes a change made to it in another tab**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-22: #120 merged 2026-12-22 on green CI, review APPROVE at ff79d52.

| | |
|---|---|
| **Issue** | Save place sends every field of the form, not only the ones the user changed, so a value changed elsewhere after the form was opened (a rename in another tab) is silently written back to the old one. B-011 fixes only a rename made on the same page. |
| **Reproduce** | Browser repro on PR #119's branch, invented data, 2026-12-22: tab 1 opens Edit Quiet Cove (category Old, tag water); tab 2 renames Old to New and water to sea, and the server has New and sea; tab 1 changes only the notes and saves: the server has Old and water again. |
| **Check** | A failing page test first: saving an edited place sends only the fields the user changed since the form was opened; a new place still sends them all. In a two-tab browser run a rename made in the other tab survives the save. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-22: #120 merged 2026-12-22 on green CI, review APPROVE at ff79d52. 2026-12-22: opened; first step B-013-T01. 2026-12-22: B-013-T01 implemented, waits on its merge; evidence in the step. Known limit, not planned (2026-12-22): if the server saves but its reply is lost, and the user then changes a field back to its opened value and saves again, that field is not sent and the server keeps the first save. The server runs on the same machine, so a lost reply is unlikely; closing and reopening the page shows the real values.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-22 |
| Verification | Page tests and e2e/place-save.spec.ts in CI; two-tab browser run 2026-12-22 on the local server |
| Reviewed | 2026-12-22 |

</details>

---

### B-007

**A trip keeps the old location of a saved place used as its start or end**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-22: #122 merged 2026-12-22 on green CI, review APPROVE at 7f646ee; main CI run 51065855200 on fc1933d green.

| | |
|---|---|
| **Issue** | A trip's from/to (and settings.home) store a copy of a saved place's location next to its placeId. Moving that place (PATCH /api/places/:id with a new location) updates neither: store.update replaces only the place row. The trip editor routes a place: choice from the place's current location, while hobo_trip_totals (MCP) and every other reader of the stored trip route from the old copy, so the app and trip_totals give different numbers again (the B-006 goal), and the home choice routes from the old copy in both. Found by the 2026-12-20 full audit (UTC). |
| **Reproduce** | Audit repro on main 775c0a3 (invented data): create place Base camp at 45.1,12.1; create a trip with from and to {name, location, placeId} of that place; update the place's location to 46.5,11.3; getTrip(...).from.location is still 45.1,12.1. |
| **Check** | A failing test first (server, across store and MCP trip_totals): after a saved place's location changes, a trip whose from/to or settings.home names it by placeId routes from the new location in the editor, trip_totals and exports alike. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-22: #122 merged 2026-12-22 on green CI, review APPROVE at 7f646ee; main CI run 51065855200 on fc1933d green. 2026-12-20: opened by the full audit (PR #115); first step B-007-T01. 2026-12-22: B-007-T01 implemented, waits on its merge; evidence in the step.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-20 |
| Verification | Server tests and e2e/moved-place.spec.ts in CI; the exports read the same stored trip (F-008-T08) |
| Reviewed | 2026-12-20 |

</details>

---

### B-014

**The start page says there is nothing yet when places and trips exist**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-22: #123 merged 2026-12-22 on green CI, review APPROVE at 2ced729; main CI run 51082194229 on 2578f84 green.

| | |
|---|---|
| **Issue** | The start page is still the scaffold: it always shows "Nothing here yet: places come first" and a fixed list of times on site. Found 2026-12-22 in the rehearsal of F-037 with two places and one trip saved. |
| **Reproduce** | Save a place and a trip, open /. |
| **Check** | The start page shows or leads to the saved places and trips; the empty text appears only without data. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-22: #123 merged 2026-12-22 on green CI, review APPROVE at 2ced729; main CI run 51082194229 on 2578f84 green. 2026-12-22: opened; first step B-014-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-22 |
| Verification | Page and browser tests in CI; seen in a browser on 5d4bde9 |
| Reviewed | 2026-12-22 |

</details>

---

### B-015

**Keyboard focus is lost after creating a place in the trip editor and after opening a trip**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-22: #126 merged 2026-12-22 on green CI, review APPROVE at 7d3f03b; main CI run 51088097824 on 696c212 green.

| | |
|---|---|
| **Issue** | On Trips, focus falls to the page body when Create place and add stop succeeds (the button disables itself as the name field empties) and when Edit opens a saved trip (the pressed button leaves the page). A keyboard or screen-reader user loses their place. The same fault on Places was B-012. |
| **Reproduce** | At /trips, with the keyboard: open Edit on a saved trip and read document.activeElement: it is BODY. In the editor type a name in Add a place by name, Tab to Create place and add stop, press Enter: it is BODY again. Seen 2026-12-22 on main fc1933d in Chromium (F-003-T04). |
| **Check** | After Create place and add stop, focus is on Add a place by name; after Edit, focus is in the opened editor; both by keyboard in a browser. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-22: #126 merged 2026-12-22 on green CI, review APPROVE at 7d3f03b; main CI run 51088097824 on 696c212 green. 2026-12-22: opened; first step B-015-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-22 |
| Verification | Page tests in CI; keyboard walk in Chromium 2026-12-22; no screen reader |
| Reviewed | 2026-12-22 |

</details>

---

### B-017

**An installed Hobo can lose sight of its data in an update or a cut restore**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P1 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-22: #128 merged 2026-12-22 on green CI, review APPROVE at 9363bfd; main CI run 51088097824 on 696c212 green.

| | |
|---|---|
| **Issue** | Two gaps in npm run service (F-037). (a) restore cut after it set the data aside, then a restart of the Mac: launchd starts the new version on an empty folder; once it answers, status says Hobo is running with 0 places and the update counts as done. (b) An update whose new version answers but lost data counts as done, and its snapshot joins the ordinary ones, of which only five are kept. |
| **Reproduce** | The B-017 tests in server/service.test.ts, without the fix (main 2578f84). |
| **Check** | After a cut restore and a restart nothing runs on an empty folder, and restore finishes the job; an update after which there are fewer places, trips or images is reported, keeps its snapshot and blocks the next install until the owner restores or says the change was theirs. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-22: #128 merged 2026-12-22 on green CI, review APPROVE at 9363bfd; main CI run 51088097824 on 696c212 green. 2026-12-22: opened; first step B-017-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-22 |
| Verification | Service tests in CI; rehearsed with the real launchd in a scratch home, not on the owner's install; the Mac restart was simulated |
| Reviewed | 2026-12-22 |

</details>

---

### B-018

**An update can start its snapshot before the old version has closed the database**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P1 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-22: #130 merged 2026-12-22 on green CI, review APPROVE at fddef37; main CI run 51096933891 on 5d4bde9 green.

| | |
|---|---|
| **Issue** | The Mac's Hobo stops for an update: its port is free before its last write is done and its database is closed. The update waits only for the port, so the snapshot stops with 'database is locked' (seen in CI on #127), or misses the last change. The install stops safely, but the owner sees an error that a second try does not give. |
| **Reproduce** | Update a service that needs a moment to close its data after its port is free: server/service.test.ts and server/backup.test.ts do it with a delayed close and a held lock. |
| **Check** | An update or a restore goes on only once the old version has let go of its data; a backup waits up to ten seconds for a locked database; both then say plainly what is wrong and leave no half backup. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-22: #130 merged 2026-12-22 on green CI, review APPROVE at fddef37; main CI run 51096933891 on 5d4bde9 green. 2026-12-22: opened; first step B-018-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-22 |
| Verification | Service and backup tests in CI; the late write rehearsed with the real launchd in a scratch home, not on the owner's install |
| Reviewed | 2026-12-22 |

</details>

---

### B-020

**Save trip drops what was added while the editor was open**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P1 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-22: #138 (B-020-T01) and #140 (B-020-T02) merged 2026-12-22 on green CI, reviews APPROVE at 832ab47 and 0d629e4; main CI run 51119199577 on 19849f5 green.

| | |
|---|---|
| **Issue** | The trip editor saves every field of the trip as it was opened, with no check for a newer version. A stop that NERV or another tab added meanwhile is lost, and nothing says so. |
| **Reproduce** | At /trips open Edit on a saved trip and change its name. Add a place to the trip with hobo_add_place_to_trip, or in another tab. Press Save trip: Trip saved, and the added stop is gone. |
| **Check** | Save is refused with a plain message in view, the typed values stay in the form, and the added stop stays in the trip. After Cancel and Edit the newer trip opens and can be saved. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-22: #138 (B-020-T01) and #140 (B-020-T02) merged 2026-12-22 on green CI, reviews APPROVE at 832ab47 and 0d629e4; main CI run 51119199577 on 19849f5 green. 2026-12-22: opened; first step B-020-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-22 |
| Verification | Seen in a browser against a temporary Hobo with invented data, and in e2e/trip-stale-save.spec.ts and e2e/place-save.spec.ts. Two changes in the same millisecond are not noticed. |
| Reviewed | 2026-12-22 |

</details>

---

### B-021

**A late answer for one trip lands in the form of another**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-22: #139 (B-021-T01), #140 (B-021-T02, B-021-T03) and #141 (B-021-T04) merged 2026-12-22 on green CI, reviews APPROVE at 0962442, bdc8686, 0d629e4 and d1ab010; main CI run 51122131892 on 9e1230a green.

| | |
|---|---|
| **Issue** | The trip editor takes the answer of a plan switch or copy into whatever form is open when it comes. After Cancel, that is the form of another trip or a new one: it then shows the first trip's stops, and a new trip can be saved with them. |
| **Reproduce** | At /trips edit a trip with two plans and switch the plan. Before the answer comes press Cancel, then Add trip. When the answer comes, the new form's days hold the first trip's stops where the dates match. |
| **Check** | An answer for a form that was left changes only that trip in the list, never the open form. Edit opens the trip as saved now. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-22: #139 (B-021-T01), #140 (B-021-T02, B-021-T03) and #141 (B-021-T04) merged 2026-12-22 on green CI, reviews APPROVE at 0962442, bdc8686, 0d629e4 and d1ab010; main CI run 51122131892 on 9e1230a green. 2026-12-22: opened; first step B-021-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-22 |
| Verification | Tried by the reviewer in a browser against a temporary Hobo with invented data; page tests for each case. Closing the browser tab during a save is not held back. |
| Reviewed | 2026-12-22 |

</details>

---

### B-022

**A shared trip shows a photo with a licence without its credit**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-22: Closed 2026-12-22: #144 (B-022-T01) merged on green CI, review APPROVE at 1bcab9e; main CI run 51130938165 on 843a73d green.

| | |
|---|---|
| **Issue** | A photo saved with its source, licence, author and link (hobo_set_place_image) shows that credit in the place's own gallery, but not on the public share page. Some licences ask for the credit wherever the photo is shown. |
| **Reproduce** | Give a place a photo with a credit, put the place in a trip and make a share link (POST /api/trips/:id/shares). Open the link: the photo is there, its author and licence are not. |
| **Check** | Under a photo that has a credit the share page shows author and licence with a link to the source; a photo without one shows nothing extra. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-22: Closed 2026-12-22: #144 (B-022-T01) merged on green CI, review APPROVE at 1bcab9e; main CI run 51130938165 on 843a73d green. 2026-12-22: opened; first step B-022-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-22 |
| Verification | Failing test first; the page was looked at in light and dark at phone width. |
| Reviewed | 2026-12-22 |

</details>

---

### F-003

**Trips: dates, start and end, stops**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-22: Closed 2026-12-22: all seven steps are closed; the last are F-003-T06 (#136) and F-003-T07 (#146), merged on green CI; main CI run 51137041438 on 801e637 green.

| | |
|---|---|
| **Issue** | A trip has dates (a single day or several), a start and an end (home by default) and stops, picked from places or added on the fly. |
| **Reproduce** | There is no trip yet. |
| **Check** | A trip can be created for one or more days; from and to default to the home set in settings and can be changed; stops are picked from places or created on the fly (which adds a place); stops can be reordered and moved between days. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-22: Closed 2026-12-22: all seven steps are closed; the last are F-003-T06 (#136) and F-003-T07 (#146), merged on green CI; main CI run 51137041438 on 801e637 green. 2026-12-22: F-003-T04 (#125) and F-003-T05 (#132, home on the Places page, private in NERV's answers) closed; evidence in the steps. F-003-T06 (#136): six Home cases in pack hobo-v1 1.2.0, implemented; no model run yet. 2026-11-27: F-003-T01 ([#6](https://github.com/voidbrain/hobo/pull/6), CI 45720389688) and F-003-T02 ([#30](https://github.com/voidbrain/hobo/pull/30), CI 46002161841) are verified from green CI; #30 added `/trips`, trip create/edit, from/to selection, date-based stops, place search/category/tag filters, and create-a-place-and-add-stop. Owner walkthroughs for T02 are in `docs/manual-checks/places-and-trips.md`. F-003-T03 is implemented in this branch, pending PR and CI: adds drag/drop and keyboard buttons to reorder stops within a day and move them between days. 2026-11-25: F-003-T01 implemented in [#6](https://github.com/voidbrain/hobo/pull/6): added framework-free `src/app/core/trip.ts` (`Trip`, `TripDay`, `TripEndpoint`, `HoboSettings`, pure helpers `datesBetween`, `reconcileTripDays`, `addTripStop`, `removeTripStop`, `moveTripStop`, `tripPlaceIds`, and validators `validateSettingsPatch`, `validateNewTrip`, `validateTripPatch`), SQLite `settings` and `trips` tables with place-reference integrity, `/api/settings` and `/api/trips` endpoints in `server/app.ts`, `TripsApi` in `src/app/data/trips-api.ts`, and `docs/DESIGN.md` updates. 2026-11-25: step plan adopted with the record (owner-approved project setup, `workItems.featurePlans`): F-003-T01, F-003-T02, F-003-T03. Verification: Unit/integration · 2026-11-27 · F-003-T01 (#6 CI 45720389688) and F-003-T02 (#30 CI 46002161841) green; T03 local checks and CI pending. Browser · 2026-12-22 · F-003-T02 walkthrough passed on main `fc1933d` (F-003-T04, `docs/acceptance/F-003-T04/`). F-003-T03 walkthrough passed on 2026-12-22 with the B-015 fix, by pointer drag, by keyboard and by tapping the buttons on a simulated 390 px touch screen; order and day persist after a reload (`docs/acceptance/F-003-T03/`). In that simulation a finger drag did not move a stop; not tried on a real phone, where the buttons do the same PR / evidence: [#1](https://github.com/voidbrain/hobo/pull/1); [#6](https://github.com/voidbrain/hobo/pull/6) (F-003-T01, CI 45720389688); Test: `src/app/core/trip.spec.ts`, `src/app/data/trips-api.spec.ts`, `server/trips.test.ts` (`193bbca`); F-003-T02: `src/app/app.routes.spec.ts`, `src/app/pages/trips/trips-page.spec.ts` (105 Angular tests; CI 46002161841); F-003-T03 tests: `src/app/pages/trips/trips-page.spec.ts` (failing-first keyboard/drag/drop persistence cases); Review: 2026-11-26 Claude (Opus), no blockers; added API error, time-zone and deleted-place tests; [#30](https://github.com/voidbrain/hobo/pull/30); [#31](https://github.com/voidbrain/hobo/pull/31)

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-11-25 |
| Verification | Page, server and browser tests; walkthroughs in docs/acceptance/F-003-T03 and F-003-T04. No model has run the Home cases of the Gauntlet pack: nerv:F-120-T11. |
| Reviewed | 2026-11-27 |

</details>

---

<a id="archive-week-2026-12-28"></a>
## Closed 2026-12-28

### B-023

**README names the backup command and says NERV's connection is still to be made**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-28: #151 merged; main CI run 52286748299 on a216f01 green. Checked on 2026-12-28 on main by a reader who built none of it.

| | |
|---|---|
| **Issue** | README.md says NERV reads and changes trips, although the lasting connection (F-037-T02) is planned, and does not name npm run backup and its schedule templates (F-019). |
| **Reproduce** | Read README.md beside the code, npm and the step records on origin/main (2026-12-23); compare with package.json and docs/DESIGN.md, Backup. |
| **Check** | README says NERV can, and names the backup command with a link to its section. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-28: #151 merged; main CI run 52286748299 on a216f01 green. Checked on 2026-12-28 on main by a reader who built none of it. 2026-12-22: opened; first step B-023-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-22 |
| Verification | README.md says NERV can read and change trips once it is connected, and names npm run backup with a link to docs/DESIGN.md, Backup. The command as written made a backup of an invented trip folder, with its database in it. |
| Reviewed | 2026-12-22 |

</details>

---

### B-024

**Agent rules describe the project as it is on main**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-28: #154 merged; main CI run 52286748299 on a216f01 green. Checked on 2026-12-28 on main by a reader who built none of it.

| | |
|---|---|
| **Issue** | AGENTS.md leaves out the required e2e job and its command, and calls the map providers planned although they are built. |
| **Reproduce** | Read the lines named in the Issue at the commit before this fix, against the files, scripts, records and GitHub settings they describe (prompt audit, 2026-12-23). |
| **Check** | The required jobs match GitHub's branch protection, the command list has npm run e2e, and the map lines describe src/app/maps/ and server/. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-28: #154 merged; main CI run 52286748299 on a216f01 green. Checked on 2026-12-28 on main by a reader who built none of it. 2026-12-23: opened; first step B-024-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-23 |
| Verification | AGENTS.md line 25 requires check and e2e; GitHub's branch protection answers the same two. Line 42 has npm run e2e; line 8 describes src/app/maps/ and server/ as they are. |
| Reviewed | 2026-12-23 |

</details>

---

### F-035

**A PR that changes only records skips the heavy CI steps**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-28: #148 merged; main CI run 52286748299 on a216f01 green. Checked on 2026-12-28 on main by a reader who built none of it.

| | |
|---|---|
| **Issue** | CI runs every step on every PR (1.7 min, 2 jobs, median of eight runs on 2026-12-22), also when only records changed: the verification planner is off here. Owner 2026-12-22 in chat, about running only the tests a change needs: "shouldnt have been already ??", then "on on all". |
| **Reproduce** | Open a PR that changes only docs/work/**: every test step runs. |
| **Check** | A records-only PR skips the heavy steps, says so in the job summary and still reports every check under its own name; any other change, a train, a push to main and a failed plan run everything. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-28: #148 merged; main CI run 52286748299 on a216f01 green. Checked on 2026-12-28 on main by a reader who built none of it. 2026-12-22: opened; first step F-035-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-22 |
| Verification | Read from GitHub's step results: #157, one record file, skipped tests, server tests, coverage, types, build and browser tests, and both required checks reported success; #158, code, ran every one of them. That a train, a push to main and a failed plan run everything is read in ci.yml, not seen. |
| Reviewed | 2026-12-22 |

</details>

---

### F-038

**Hobo's service tells NERV what it is: name, version and last use**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-28: #158 merged; main CI run 52286748299 on a216f01 green. Checked on 2026-12-28 on main by a reader who built none of it.

| | |
|---|---|
| **Issue** | Owner 2026-12-22 in chat: "on nerv or standalone a dashboard to open apps? even run if npm not running?", then "launcher ok". NERV plans one Apps page (nerv:F-265) that starts, stops and opens each app without a terminal. Hobo's service (F-037, pull request 123) starts with the Mac and runs from its own copy; NERV cannot yet ask it which app and version answers. |
| **Reproduce** | Ask the service which app and version it is: no answer names them. |
| **Check** | The installed copy holds the small file that names the app, and the service answers with its id, version and last use; no place, trip or key is in either; the service stays always on. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-28: #158 merged; main CI run 52286748299 on a216f01 green. Checked on 2026-12-28 on main by a reader who built none of it. 2026-12-22: opened; first step F-038-T01. Order: after the River and the printer work (owner session, 2026-12-22).

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-22 |
| Verification | The five tests of the file and the answer pass on main (app-health.test.ts, service.test.ts). The answer holds app, version, last use and busy only. The file, private to the user, also names the code checkout it was built from, as NERV's app contract asks; no place, trip or key. |
| Reviewed | 2026-12-22 |

</details>

---

### F-039

**Reconcile 🦺 Harness 14.9.0 to 14.13.0**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-28: #148 and #152 merged; main CI run 52286748299 on a216f01 green. Checked on 2026-12-28 on main by a reader who built none of it.

| | |
|---|---|
| **Issue** | 🦺 Harness 14.13.0 is out: a safer lander and sweep, claims recovered before they expire, records-only PRs that skip the heavy CI steps. Hobo is on 14.9.0. |
| **Reproduce** | npm run check:freshness lists the template files changed since v14.9.0. |
| **Check** | check-harness --strict matches v14.13.0: every copied file byte-identical with the tag, adapted files carry the template diff with every project line kept; checks and CI green. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-28: #148 and #152 merged; main CI run 52286748299 on a216f01 green. Checked on 2026-12-28 on main by a reader who built none of it. 2026-12-22: opened; first step F-039-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-22 |
| Verification | All 79 copied files are byte for byte those of the template's tag v14.14.0, which followed 14.13.0. Not compared again: the adapted files, line by line. Template 14.16.0 is out and is no part of this record. |
| Reviewed | 2026-12-22 |

</details>

---

### B-026

**A trip name that two trips share is asked back**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-28: [#162](https://github.com/voidbrain/hobo/pull/162) merged as a3d7071; main CI run 52303567847 green on 4103fa1.

| | |
|---|---|
| **Issue** | The MCP tools take a trip by id or name. When two trips have the same full name, the older one is taken without a word, also by hobo_add_place_to_trip, which then writes into it. A part of a name that matches several trips is refused, as DESIGN.md says; an equal full name is not. |
| **Reproduce** | Save two trips named Agosto, 2025 and 2026. get_trip with trip Agosto answers the 2025 one; hobo_add_place_to_trip with tripId Agosto adds the stop to 2025-08-01 and reports success. |
| **Check** | A full name shared by two or more trips is refused by every tool that takes a trip, nothing is written, and the refusal tells the trips apart by dates and id; an id, or a full name only one trip has, works as now. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-28: [#162](https://github.com/voidbrain/hobo/pull/162) merged as a3d7071; main CI run 52303567847 green on 4103fa1. 2026-12-28: opened; first step B-026-T01. 2026-12-28: B-026-T01 implemented on branch coding/b-026-t01-6b8f4a98 (test commit first, then the fix in server/mcp.ts findTrip) ([#162](https://github.com/voidbrain/hobo/pull/162)). Reviewed on the same day: nothing to repair; DESIGN.md names the refusal.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-28 |
| Verification | 2026-12-28, on main 4103fa1: get_trip, trip_totals and hobo_add_place_to_trip refuse a full name two trips share, name both by dates and id, and write nothing; an id still works. The test is red without the fix |
| Reviewed | 2026-12-28 |

</details>

---

### B-028

**Changing a place's image list keeps files and list in step**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-28: [#164](https://github.com/voidbrain/hobo/pull/164) merged as 35b249a; main CI run 52303567847 green on 4103fa1.

| | |
|---|---|
| **Issue** | PATCH /api/places/:id accepts any image names: one with no file, or one of another place. Names taken out of the list leave their file and credit behind, while DELETE of the image removes both. No page sends this field today; only a direct caller of the local API does. |
| **Reproduce** | PATCH the image list to one invented name: 200, and the image answers 404. Upload a photo, then PATCH an empty list: 200, and the file is still in the images folder. |
| **Check** | A PATCH can only reorder or remove images the place has; a removed one loses its file and credit when no place uses it; any other name is a 400. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-28: [#164](https://github.com/voidbrain/hobo/pull/164) merged as 35b249a; main CI run 52303567847 green on 4103fa1. 2026-12-28: opened; first step B-028-T01. 2026-12-28: B-028-T01 implemented ([#164](https://github.com/voidbrain/hobo/pull/164)): the PATCH checks the names against the place's own images, and cleans up with the same function as DELETE, which keeps the file and credit of an image another place uses. Review on the same day: `server/share.test.ts` gave its place a photo through the PATCH this step closes, so it now names it when it creates the place; tests added for an image two places use, and for a PATCH that is refused or names no images. Creating a place still accepts any image names, as before.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-28 |
| Verification | 2026-12-28, on main 4103fa1: a name the place does not have, or one of another place, is a 400 and changes nothing; the list can be reordered; a removed image loses its file and credit unless another place uses it. The tests are red without the fix |
| Reviewed | 2026-12-28 |

</details>

---

### B-027

**The MCP read tools refuse an argument they do not know**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-28: [#163](https://github.com/voidbrain/hobo/pull/163) merged as e69cffc; main CI run 52308419813 green on ba01a4a.

| | |
|---|---|
| **Issue** | list_places, get_trip and trip_totals declare additionalProperties false but ignore an unknown argument. A misspelled day gives the totals of the whole trip, a misspelled category every place. The write tools already refuse it by name (F-018-T02). |
| **Reproduce** | Call trip_totals with trip and dya 2026-08-01: the answer has scope 'whole trip' and no error. Call list_places with catgory: every place comes back. |
| **Check** | Each tool refuses an argument its schema does not name, by that name, in the wording hobo_add_place_to_trip uses; known arguments work as now. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-28: [#163](https://github.com/voidbrain/hobo/pull/163) merged as e69cffc; main CI run 52308419813 green on ba01a4a. 2026-12-28: opened; first step B-027-T01. 2026-12-28: B-027-T01 implemented on branch coding/b-027-t01-950de397: one check in callTool from each tool's schema. Nothing is left to check. Review on the same day ([#163](https://github.com/voidbrain/hobo/pull/163)): `constructor` and other names every object has passed the first version; they are refused too.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-28 |
| Verification | 2026-12-28, on main ba01a4a: each of the six tools refuses an argument its schema does not name, by that name; the tests are red without the check |
| Reviewed | 2026-12-28 |

</details>

---

### B-029

**Saved photos keep only the parts an image needs**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-28: [#165](https://github.com/voidbrain/hobo/pull/165) merged as a216f01; main CI run 52308419813 green on ba01a4a.

| | |
|---|---|
| **Issue** | PNG and WebP photos are cleaned by a list of known metadata parts to remove, so a part not on the list is stored and also served on the share page. DESIGN.md promises that EXIF, GPS, XMP and comments are gone; other containers for such data pass. |
| **Reproduce** | Upload a PNG with a text part and a private part, both with invented text: the first is gone, the second is in the stored file. The same with an unlisted WebP part (sanitizeImage). |
| **Check** | PNG and WebP keep a named list of parts needed to show the picture (colour, transparency and animation included) and drop every other; pictures look the same; photos saved before are cleaned when they are served on the share page, as now. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-28: [#165](https://github.com/voidbrain/hobo/pull/165) merged as a216f01; main CI run 52308419813 green on ba01a4a. 2026-12-28: opened; first step B-029-T01. 2026-12-28: B-029-T01 implemented on branch coding/b-029-t01-291dec03 (failing test first, then the fix): PNG and WebP keep a named list of needed parts in server/images.ts and drop the rest; 0 h remain. Served photos are still cleaned by the same sanitizer on the share page. Not yet merged. 2026-12-28: review of B-029-T01 ([#165](https://github.com/voidbrain/hobo/pull/165)), failing tests first: the parts inside a frame of an animated WebP were kept whole; each frame now keeps its bitstream and alpha only, and a broken frame is refused. PNG also keeps `mDCV` and `cLLI`, the colour parts of an HDR picture. `pHYs` (print size) is dropped.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-28 |
| Verification | 2026-12-28, on main ba01a4a: PNG and WebP keep only the listed parts, also inside a frame; four pictures decode to the same pixels after the cleaning; the share page cleans what it serves; the tests are red without the fix |
| Reviewed | 2026-12-28 |

</details>

---

### B-031

**Hobo does not start while another program reads its database**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-28: [#166](https://github.com/voidbrain/hobo/pull/166) merged as f8d6ee8; main CI run 52308419813 green on ba01a4a.

| | |
|---|---|
| **Issue** | The service test "runs without the share page when another program took its port" (F-008-T14) failed once on a CI runner with "Hobo runs" after 5380 ms (2026-12-28). The new server had ended, not started slowly. Two causes, both reproduced: 1. In the server: `openPlaceStore` opens the database without waiting. While another connection reads or recovers it, as `npm run service -- status` and a backup do for a moment, the start ends with "database is locked" (`PRAGMA journal_mode = WAL`). launchd starts Hobo again, after its pause of some seconds. 2. In the test: it starts the new server as soon as the old one's share port is free. A server frees its ports before its data (B-018), so the new one can find the data in use and stops with "another Hobo server uses …", which is right. The launchd of the test does not start a program again, so the test waited its 5 seconds for a program that had ended. Which of the two it was on the runner is not known: the log does not keep the server's output. |
| **Reproduce** | 1. Keep a database exclusively for 0.3 s from another thread and call `openPlaceStore`: it throws at once. In the service test, with cause 2 repaired, 2 of about 36 runs failed this way (the test asks for the status in a loop). 2. Let the old server keep its data 0.3 s after its ports (`closesSlowly(300)`): the test fails every time. |
| **Check** | A server that finds its database in use for a moment waits and starts; the test starts the new server only once the old program has ended; the limit of the test is not longer. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-28: [#166](https://github.com/voidbrain/hobo/pull/166) merged as f8d6ee8; main CI run 52308419813 green on ba01a4a. 2026-12-28: opened; first step B-031-T01. 2026-12-28: B-031-T01 implemented ([#166](https://github.com/voidbrain/hobo/pull/166)), each part with its failing test first. The server waits up to 10 seconds (`LOCK_WAIT_MS`, as a backup does) for a database that is in use. The service test waits for the end of the old program; it passed 60 times in a row on the Mac with an old server that closes 0.3 s late, with the same limit of 5 seconds.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-28 |
| Verification | 2026-12-28, on main ba01a4a: a start waits for a database in use for a moment, and the share port test waits for the end of the old program; both tests are red without it |
| Reviewed | 2026-12-28 |

</details>

---

### F-042

**Moving a trip to other dates and the stops of its plans**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟡 Medium |

💻 **→ Human action required: No**<br />Closed 2026-12-28: [#167](https://github.com/voidbrain/hobo/pull/167) and [#169](https://github.com/voidbrain/hobo/pull/169) merged as 4103fa1; main CI run 52308419813 green on ba01a4a.

| | |
|---|---|
| **Issue** | From the audit of 2026-12-28 (proposal P2). A trip keeps the stops of the dates it still has; stops on other dates are dropped in every plan when the trip is saved (docs/DESIGN.md). A trip of 1 to 2 August moved to September loses every stop of every plan, with no way back, and the editor says nothing: the days are drawn empty, and the other plans are not shown at all. |
| **Reproduce** | Open a saved trip with stops, set both dates to another month and save: every day of every plan is empty, and no message came before. |
| **Check** | Before saving, the editor says how many stops, in which plan, would leave the trip; the owner has decided whether the stops move along with the dates. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-28: [#167](https://github.com/voidbrain/hobo/pull/167) and [#169](https://github.com/voidbrain/hobo/pull/169) merged as 4103fa1; main CI run 52308419813 green on ba01a4a. 2026-12-28: opened; first step F-042-T01. 2026-12-28, the owner's question (F-042-T02). You move a trip to other dates. What happens to its stops? - **A, as today:** a stop belongs to its date. Stops on dates that the trip no longer has are removed when you save, in every plan. The editor now warns you first (F-042-T01). Right when you make a trip longer or shorter. - **B, the stops move along:** day 1 stays day 1, in every plan. Moving a trip by a week keeps everything. If the trip also gets shorter, the stops of the days that no longer exist are removed, and the warning names them. It is about 1 h of agent work and changes the rule in `docs/DESIGN.md`. A detail comes with it: when only the start date changes, the trip gets longer or shorter instead of moving, so the stops stay on their dates. Answer with A or B. 2026-12-28: F-042-T01 implemented ([#167](https://github.com/voidbrain/hobo/pull/167)), failing tests first. By reading, the editor had no warning. It now says under the dates and again above Save how many stops the new dates remove and in which plan, for example "4 stops (2 in Plan 1, 2 in Plan 1 copy) are on days outside these dates". Before, adding or moving a stop after a change of dates already dropped the others from the open form; now they stay until Save, and the old dates bring them back. The rule itself is unchanged. Seen at 1280 px light and 390 px dark. 2026-12-28, found by the browser test on the runner: with two plans the table that compares them was wider than a phone and pushed the form's parts out of its edge, also without the warning. Its type and cells are smaller now, at every width. 2026-12-28, the owner's decision (F-042-T02): B, "day 1 stays day 1, in every plan". The rule built in F-042-T03: when the start moves, every stop moves by the same number of days, also when the end stays as it is; when only the end changes, nothing moves. This replaces the detail in the question above, where a trip whose start alone changed kept its stops on their dates: day 1 would then not stay day 1. 2026-12-28: F-042-T03 implemented ([#169](https://github.com/voidbrain/hobo/pull/169)), failing tests first. When the start moves, the stops of every plan move by the same number of days, in the form and through `PATCH /api/trips/:id`; stops past the new last day go, and the form names those and only those. The form's own ties to a day move too: the day to add a stop to, the days ticked in the summary and the order tried in the what-if. A plan opened after the dates changed is shown on the new days. The API follows the same rule, because the request holds the new dates and only the server knows the other plans; the same request sent again moves nothing more. No MCP tool changes a trip's dates. A trip holds nothing else with a date: no day notes, bookings, times or photo days. On the way: the list "Add a stop to this day" could show another day than the one a stop went to after its days were replaced; it now shows the chosen one. Seen at 1280 and 390 px, light and dark.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-28 |
| Verification | 2026-12-28, on main ba01a4a: the stops of every plan move with the start, in the form and through the API, and the form names before Save the ones past the last day; the owner chose this on 2026-12-28; the tests are red without each part |
| Reviewed | 2026-12-28 |

</details>

---

## Closed 2026-12-30

### F-020

**Reconcile to the current 🦺 Harness release, with built backlog views**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-30: every step read on main and closed. F-020-T03: conventions.sourceDirs lists src and server; check:conventions passes on main today and refuses a second definition; green in CI run 52629349426 (7ada5ec6; main has only two step files more since).

| | |
|---|---|
| **Issue** | 🦺 Harness F-140 (NERV owner 2026-12-10, "yes"): every project stops committing docs/BACKLOG.md and builds it on the backlog-views branch, so parallel PRs no longer conflict on it; this project is on Harness 10.27.0, and built views arrive with its reconcile. |
| **Reproduce** | `npm run check:freshness` reports the harness release behind. |
| **Check** | `F-020-T01`: reconciled to the release that ships project-harness:F-140-T01 (APPLY.md, Reconciling); docs/BACKLOG.md no longer tracked, ignored, and published on backlog-views; check:fast and the tests pass. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-30: every step read on main and closed. F-020-T03: conventions.sourceDirs lists src and server; check:conventions passes on main today and refuses a second definition; green in CI run 52629349426 (7ada5ec6; main has only two step files more since). 2026-12-28: F-020-T03 implemented on Harness 14.14.0 (B-220 fix): check:conventions holds server/ to the registry too. 2026-12-22: F-020-T02 (#142), F-020-T04 (#146) and F-020-T05 (#143) closed; evidence in the steps. Open: F-020-T03, which waits for project-harness:B-220-T01. 2026-12-22: F-020-T01 closed; its one part with no owner, docs/entities.json, is F-020-T02 (#118). 2026-12-10: recorded from the NERV owner's chat. PR / evidence: Recorded 2026-12-10

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-10 |
| Verification | Pending |
| Reviewed | 2026-12-10 |

</details>

---

### B-025

**The leg-cache test does not depend on today's date**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-30: Read against the Check on 2026-12-30: #161 merged on green CI: the test has a fixed clock and passes on any date. Test: server/leg-cache.test.ts.

| | |
|---|---|
| **Issue** | A route test stores a leg dated 2026-11-26 and reads it back with the real clock. Legs expire after 30 days, so the test fails since 2026-12-26 and CI on main is red, with no fault in the app. |
| **Reproduce** | Run npx ng test --watch=false on 8b86fa4 on 2026-12-26 or later: 1 of 258 fails, 'fetches an uncached route once and serves subsequent lookups from the leg cache'. With the process clock 20 days back all 258 pass. |
| **Check** | The test passes on any date; both suites pass with the clock moved by 45, 400, 3650 and -400 days. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-30: Read against the Check on 2026-12-30: #161 merged on green CI: the test has a fixed clock and passes on any date. Test: server/leg-cache.test.ts. 2026-12-28: opened; first step B-025-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-28 |
| Verification | Pending |
| Reviewed | 2026-12-28 |

</details>

---

### F-024

**Reconcile Harness v14.1.0 (hand-built UI baseline)**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-30: the UI baseline and its reconcile record are on main and check:conventions holds them in CI; Harness 14.1.0 is long passed (18.0.1).

| | |
|---|---|
| **Issue** | Harness v14.1.0 (2026-12-14) is a minor: check:conventions can report hand-built UI the shared library's role map lists (conventions.uiRoles) and hold it to docs/ui-baseline.json, which every reconcile lowers; copied tools and procedure pages changed (procedure pages split by trigger, work:close outcome fix). This repository is on 14.0.0 |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update and the adapted pages to reconcile |
| **Check** | check-harness --strict matches v14.1.0; checks and CI green |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-30: the UI baseline and its reconcile record are on main and check:conventions holds them in CI; Harness 14.1.0 is long passed (18.0.1). 2026-12-14 (queue H, branch `queue-h/hobo`): F-024-T02 not done, still blocked: the newest @voidbrain/bricks on npm (0.33.0) ships no ui-roles.json, and Hobo does not depend on @voidbrain/bricks yet (F-010-T02). The step waits on 🧱 Bricks:F-062-T01 being published. 2026-12-14: opened; first step F-024-T01. 2026-12-14: F-024-T02 (UI baseline) is the twin of F-020-T01's UI-baseline part; F-024-T02 keeps it (relates overlaps on both).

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

## Closed 2026-12-31

### B-032

**Update domutils in the lock**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-31: B-032-T01 is on main (#183): no open alert names domutils. No test: only the list of known advisories shows it, read on GitHub on 2026-12-31.

| | |
|---|---|
| **Issue** | Update domutils in the lock: finding domutils-alerts-open of docs/audits/2026-12-28-full.md. |
| **Reproduce** | Read the finding and look at the place it names. |
| **Check** | No open alert names domutils. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-31: B-032-T01 is on main (#183): no open alert names domutils. No test: only the list of known advisories shows it, read on GitHub on 2026-12-31. 2026-12-29: opened from the outcomes of the audit; first step B-032-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-29 |
| Verification | Pending |
| Reviewed | 2026-12-29 |

</details>

---
