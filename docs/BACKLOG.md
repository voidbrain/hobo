# <a id="top"></a>Hobo backlog

Current work ledger, reviewed 22 December 2026 against main `6fab7d9`. PRs #117–#120 green. Generated from [record sources](work/records) and [steps](work/tasks) by `npm run work:build`: edit those, not this file. [Rules](BACKLOG-RULES.md) · [Archive](archive/README.md) · [Reading the records](#how-to-use-this-file).

<!-- totals:start -->
**Remaining effort:** 10.75 h agent + 2.75 h owner across 31 open steps of 16 features and 5 other records. 0.75 h of actual effort recorded on 1 step. Generated from the task files.
<!-- totals:end -->

## Work items

Bugs (B-) and features (F-) in one list, in work-queue order. Steps: `effort` = remaining agent time (🟢 up to 1 h · 🟡 4 h · 🔴 8 h · 🟣 more); `h` = agent hours, owner time apart; a step status is not the record's acceptance.

### <a id="b-017"></a>[🐞 B-017](#top)

**An installed Hobo can lose sight of its data in an update or a cut restore**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔺 P1 | 🟢 Small | 0 h | — | — | 🤖 | — | — |

💻 **→** Next: B-017-T01 — Failing tests first, then hold the snapshot until a restore is finished and the data is all there (Implemented; verification pending).

| | |
|---|---|
| **Issue** | Two gaps in npm run service (F-037). (a) restore cut after it set the data aside, then a restart of the Mac: launchd starts the new version on an empty folder; once it answers, status says Hobo is running with 0 places and the update counts as done. (b) An update whose new version answers but lost data counts as done, and its snapshot joins the ordinary ones, of which only five are kept. |
| **Reproduce** | The B-017 tests in server/service.test.ts, without the fix (main 2578f84). |
| **Check** | After a cut restore and a restart nothing runs on an empty folder, and restore finishes the job; an update after which there are fewer places, trips or images is reported, keeps its snapshot and blocks the next install until the owner restores or says the change was theirs. |

**Steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Areas | PRs |
|---|---|---|---|---|---|---|---|
| 🟢 Small | <a id="b-017-t01"></a>B-017-T01 — Failing tests first, then hold the snapshot until a restore is finished and the data is all there | — | 0 h | 0 h | Implemented; verification pending | maintenance | [PR #128](https://github.com/voidbrain/hobo/pull/128) recorded |
| 🟢 Small | **Total** | — | 0 h (0 of 1 steps recorded) | 0 h | 0 of 1 completed | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/B-017.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: B-017-T01: [PR #128](https://github.com/voidbrain/hobo/pull/128) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-22 |
| Verification | Pending |
| Reviewed | 2026-12-22 |

</details>

---

### <a id="b-018"></a>[🐞 B-018](#top)

**An update can start its snapshot before the old version has closed the database**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔺 P1 | 🟢 Small | 0 h | — | — | 🤖 | — | — |

💻 **→** Next: B-018-T01 — Failing tests first, then wait for the old version and for the lock, each with a limit (Implemented; verification pending).

| | |
|---|---|
| **Issue** | The Mac's Hobo stops for an update: its port is free before its last write is done and its database is closed. The update waits only for the port, so the snapshot stops with 'database is locked' (seen in CI on #127), or misses the last change. The install stops safely, but the owner sees an error that a second try does not give. |
| **Reproduce** | Update a service that needs a moment to close its data after its port is free: server/service.test.ts and server/backup.test.ts do it with a delayed close and a held lock. |
| **Check** | An update or a restore goes on only once the old version has let go of its data; a backup waits up to ten seconds for a locked database; both then say plainly what is wrong and leave no half backup. |

**Steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Areas | PRs |
|---|---|---|---|---|---|---|---|
| 🟢 Small | <a id="b-018-t01"></a>B-018-T01 — Failing tests first, then wait for the old version and for the lock, each with a limit | — | 0 h | 0 h | Implemented; verification pending | maintenance | [PR #130](https://github.com/voidbrain/hobo/pull/130) recorded |
| 🟢 Small | **Total** | — | 0 h (0 of 1 steps recorded) | 0 h | 0 of 1 completed | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/B-018.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: B-018-T01: [PR #130](https://github.com/voidbrain/hobo/pull/130) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-22 |
| Verification | Pending |
| Reviewed | 2026-12-22 |

</details>

---

### <a id="f-037"></a>[✨ F-037](#top)

**Hobo runs as a background service on the Mac, connected to NERV**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔺 P1 | 🟢 Small | 0.5 h owner | — | — | 🤖 | ⏳ 🧑‍🔧 | — |

💻 **→** Next: F-037-T01 — Install, status and uninstall of the Hobo service, with the page and the owner's data (Implemented; verification pending).

| | |
|---|---|
| **Issue** | NERV can use Hobo's tools (POST /mcp, F-011, F-018) only while someone runs npm run server: nothing starts the server with the Mac, and the owner's data sits in the development checkout (server/data, ignored by git). F-011-T02 was a trial. Owner 2026-12-22 in chat: "Hobo to NERV yes, intent from beginning". |
| **Reproduce** | Restart the Mac and ask NERV for a trip's totals: no server answers. |
| **Check** | One command installs a launchd service on a fixed loopback port that starts with the Mac, runs from its own copy (not a checkout) and keeps its data in a fixed folder; the existing places, trips and images are copied, counted and never changed; the page the owner opens shows the same data; NERV answers a trip question from chat through it. |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | Who | PRs |
|---|---|---|---|---|---|---|---|---|:---:|---|
| 🟢 Small | <a id="f-037-t01"></a>F-037-T01 — Install, status and uninstall of the Hobo service, with the page and the owner's data | 3 h | 0 h | 0 h | Implemented; verification pending | — | [F-037-T02](#f-037-t02) | trips | 🤖 | [PR #123](https://github.com/voidbrain/hobo/pull/123) service, data copy and page |
| 🟢 Small | <a id="f-037-t02"></a>F-037-T02 — Owner: install the Hobo service and connect it to NERV | — | 0 h | 0.5 h owner | Planned | [F-037-T01](#f-037-t01) | — | trips | ⏳ 🧑‍🔧 | [PR #123](https://github.com/voidbrain/hobo/pull/123) owner page |
| 🟢 Small | **Total** | 3 h (1 of 2 steps) | 0 h (0 of 2 steps recorded) | 0.5 h owner | 0 of 2 completed | | | | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-037.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-037-T01: [PR #123](https://github.com/voidbrain/hobo/pull/123) service, data copy and page · F-037-T02: [PR #123](https://github.com/voidbrain/hobo/pull/123) owner page. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-22 |
| Verification | Pending |
| Reviewed | 2026-12-22 |

</details>

---

### <a id="b-007"></a>[🐞 B-007](#top)

**A trip keeps the old location of a saved place used as its start or end**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔶 P2 | 🟢 Small | 0 h | — | — | 🤖 | — | — |

💻 **→** Next: B-007-T01 — Failing test first, then saved-place endpoints follow the place's location (Implemented; verification pending).

| | |
|---|---|
| **Issue** | A trip's from/to (and settings.home) store a copy of a saved place's location next to its placeId. Moving that place (PATCH /api/places/:id with a new location) updates neither: store.update replaces only the place row. The trip editor routes a place: choice from the place's current location, while hobo_trip_totals (MCP) and every other reader of the stored trip route from the old copy, so the app and trip_totals give different numbers again (the B-006 goal), and the home choice routes from the old copy in both. Found by the 2026-12-20 full audit (UTC). |
| **Reproduce** | Audit repro on main 775c0a3 (invented data): create place Base camp at 45.1,12.1; create a trip with from and to {name, location, placeId} of that place; update the place's location to 46.5,11.3; getTrip(...).from.location is still 45.1,12.1. |
| **Check** | A failing test first (server, across store and MCP trip_totals): after a saved place's location changes, a trip whose from/to or settings.home names it by placeId routes from the new location in the editor, trip_totals and exports alike. |

**Steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Areas | PRs |
|---|---|---|---|---|---|---|---|
| 🟢 Small | <a id="b-007-t01"></a>B-007-T01 — Failing test first, then saved-place endpoints follow the place's location | — | 0 h | 0 h | Implemented; verification pending | trips | [PR #115](https://github.com/voidbrain/hobo/pull/115) recorded (audit 2026-12-20); [PR #122](https://github.com/voidbrain/hobo/pull/122) recorded |
| 🟢 Small | **Total** | — | 0 h (0 of 1 steps recorded) | 0 h | 0 of 1 completed | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/B-007.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: B-007-T01: [PR #115](https://github.com/voidbrain/hobo/pull/115) recorded (audit 2026-12-20); [PR #122](https://github.com/voidbrain/hobo/pull/122) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-20 |
| Verification | Pending |
| Reviewed | 2026-12-20 |

</details>

---

### <a id="f-003"></a>[✨ F-003](#top)

**Trips: dates, start and end, stops**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔶 P2 | 🟢 Small | 1 h | — | — | 🤖 | — | — |

💻 **→** Next: F-003-T04 — Agent walks through the trip-editor manual check in a browser (Implemented; verification pending).

| | |
|---|---|
| **Issue** | A trip has dates (a single day or several), a start and an end (home by default) and stops, picked from places or added on the fly. |
| **Reproduce** | There is no trip yet. |
| **Check** | A trip can be created for one or more days; from and to default to the home set in settings and can be changed; stops are picked from places or created on the fly (which adds a place); stops can be reordered and moved between days. |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Areas | PRs |
|---|---|---|---|---|---|---|---|
| 🟢 Small | <a id="f-003-t04"></a>F-003-T04 — Agent walks through the trip-editor manual check in a browser | — | 0 h | 0 h | Implemented; verification pending | trips | [PR #114](https://github.com/voidbrain/hobo/pull/114) recorded; [PR #125](https://github.com/voidbrain/hobo/pull/125) recorded |
| 🟢 Small | <a id="f-003-t05"></a>F-003-T05 — Set the home place in the app | — | 0 h | 0 h | Implemented; verification pending | trips | [PR #132](https://github.com/voidbrain/hobo/pull/132) recorded |
| 🟢 Small | <a id="f-003-t06"></a>F-003-T06 — Gauntlet cases for Home in the answers | — | 0 h | 1 h | Planned | trips | — |
| 🟢 Small | **Total** | 7 h (3 of 6 steps) | 0.75 h (1 of 6 steps recorded) | 1 h | 3 of 6 completed | | |

<details><summary>Done steps (3)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-003-t01"></a>F-003-T01 — Trip model and API | 2 h | 0 h | Completed | [PR #6](https://github.com/voidbrain/hobo/pull/6) trip model, pure helpers, SQLite persistence, home settings and trips API |
| — | <a id="f-003-t02"></a>F-003-T02 — Trip editor | 3 h | 0.75 h (measured) | Completed | [PR #125](https://github.com/voidbrain/hobo/pull/125) recorded |
| — | <a id="f-003-t03"></a>F-003-T03 — Reorder stops and move them between days | 2 h | 0 h | Completed | — |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-003.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-003-T01: [PR #6](https://github.com/voidbrain/hobo/pull/6) trip model, pure helpers, SQLite persistence, home settings and trips API; step review: 2026-11-26 Claude (Opus, fresh worktree) reviewed PR #6 written by Gemini: no blockers. Added API tests for 400/404/405 answers, unknown home and endpoint places, a single day with no home, time-zone independence across a daylight-saving change, and clearing a deleted place from home and trip endpoints; documented that dates carry no time zone and that shrinking a trip drops stops outside the new range. · F-003-T02: [PR #125](https://github.com/voidbrain/hobo/pull/125) recorded · F-003-T04: [PR #114](https://github.com/voidbrain/hobo/pull/114) recorded; [PR #125](https://github.com/voidbrain/hobo/pull/125) recorded · F-003-T05: [PR #132](https://github.com/voidbrain/hobo/pull/132) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-11-25 |
| Verification | Pending |
| Reviewed | 2026-11-27 |

</details>

---

### <a id="f-024"></a>[✨ F-024](#top)

**Reconcile Harness v14.1.0 (hand-built UI baseline)**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔶 P2 | 🟢 Small | 0.5 h | — | — | 🤖 | — | — |

💻 **→** Next: F-024-T02 — Point conventions.uiRoles at Bricks' role map and write the first docs/ui-baseline.json (Planned).

| | |
|---|---|
| **Issue** | Harness v14.1.0 (2026-12-14) is a minor: check:conventions can report hand-built UI the shared library's role map lists (conventions.uiRoles) and hold it to docs/ui-baseline.json, which every reconcile lowers; copied tools and procedure pages changed (procedure pages split by trigger, work:close outcome fix). This repository is on 14.0.0 |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update and the adapted pages to reconcile |
| **Check** | check-harness --strict matches v14.1.0; checks and CI green |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Areas | PRs |
|---|---|---|---|---|---|---|---|
| 🟢 Small | <a id="f-024-t02"></a>F-024-T02 — Point conventions.uiRoles at Bricks' role map and write the first docs/ui-baseline.json | — | 0 h | 0.5 h | Planned | bricks-adoption | [PR #57](https://github.com/voidbrain/hobo/pull/57) Harness v14.1.0 reconcile; [PR #58](https://github.com/voidbrain/hobo/pull/58) twin linked; [PR #86](https://github.com/voidbrain/hobo/pull/86) recorded; [PR #99](https://github.com/voidbrain/hobo/pull/99) queue HB: skipped, Bricks need recorded |
| 🟢 Small | **Total** | — | 0 h (0 of 2 steps recorded) | 0.5 h | 1 of 2 completed | | |

<details><summary>Done steps (1)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-024-t01"></a>F-024-T01 — Copy the changed files from v14.1.0, carry the adapted diffs, move the stamp | — | 0 h | Completed | [PR #57](https://github.com/voidbrain/hobo/pull/57) Harness v14.1.0 reconcile |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-024.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-024-T01: [PR #57](https://github.com/voidbrain/hobo/pull/57) Harness v14.1.0 reconcile · F-024-T02: [PR #57](https://github.com/voidbrain/hobo/pull/57) Harness v14.1.0 reconcile; [PR #58](https://github.com/voidbrain/hobo/pull/58) twin linked; [PR #86](https://github.com/voidbrain/hobo/pull/86) recorded; [PR #99](https://github.com/voidbrain/hobo/pull/99) queue HB: skipped, Bricks need recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-14 |
| Verification | Pending |
| Reviewed | 2026-12-14 |

</details>

---

### <a id="f-010"></a>[✨ F-010](#top)

**Shared UI built to move to 🧱 bricks**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔹 P3 | 🟡 Medium | 2 h | `bricks:F-007-T03` | [F-027-T03](#f-027-t03) | ⏳ | — | — |

💻 **→** Next: F-010-T02 — Move shared components to bricks (Planned).

| | |
|---|---|
| **Issue** | Shared components should come from 🧱 bricks (coordinator coordinator:F-012), the planned shared UI library voidbrain/bricks. Until it exists, Hobo builds its shared components so they can move there unchanged. |
| **Reproduce** | — |
| **Check** | Shared components live in `src/app/shared/`, take inputs and outputs only, use tokens only and inject no app service, and a lint rule enforces it; once bricks exists, they move there and Hobo imports them. |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | PRs |
|---|---|---|---|---|---|---|---|---|---|
| 🟡 Medium | <a id="f-010-t02"></a>F-010-T02 — Move shared components to bricks | 2 h | 0 h | 2 h | Planned | `bricks:F-007-T03` | [F-027-T03](#f-027-t03) | bricks-adoption | — |
| 🟡 Medium | **Total** | 3.5 h | 0 h (0 of 2 steps recorded) | 2 h | 1 of 2 completed | | | | |

<details><summary>Done steps (1)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-010-t01"></a>F-010-T01 — Bricks-ready contract and check | 1.5 h | 0 h | Completed | [PR #39](https://github.com/voidbrain/hobo/pull/39) implemented |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-010.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-010-T01: [PR #39](https://github.com/voidbrain/hobo/pull/39) implemented. — |
| Components | — |
| Decisions | — |
| Opened | 2026-11-25 |
| Verification | Pending |
| Reviewed | 2026-11-27 |

</details>

---

### <a id="f-027"></a>[✨ F-027](#top)

**Trip editor redesign on Bricks components**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔶 P2 | 🟢 Small | 0 h | [F-010-T02](#f-010-t02), `bricks:F-064-T02`, `bricks:F-007-T04` | — | ⏳ | — | — |

💻 **→** Next: F-027-T02 — Ask Bricks for what it lacks: an app-header nav and a stop row (Planned).

| | |
|---|---|
| **Issue** | Owner 2026-12-14 (chat, on a screenshot of the trip editor): the editor uses plain browser controls and Hobo's own styling instead of 🧱 Bricks; each stop has a row of four long text buttons ("Move X up / down / to date / Remove X"); the From and To boxes sit oddly in the right column; the Summary totals float in empty space; the map is small. The two plain layout bugs are the header-links gap and the Summary empty space, fixed in #81 as their own small PR. |
| **Reproduce** | Open Trips, edit a trip at 1440 px or on a phone: see the owner's screenshot findings above. |
| **Check** | The trip editor is a form (name, dates, From, To), then a stops list, then a Summary beside a larger map. Fields use Bricks (`bx-form-field`, `bx-input` incl. type date, `bx-select`, `bx-button`); each stop is a `bx-sortable-list` item with compact `bx-icon-button`s (move up, down, to another day, remove: each with an accessible name) and drag to reorder; the totals are `bx-stat` tiles; the map is at least 520 px high on desktop. A real screenshot at 1440 and phone width, light and dark, matches the approved mock side by side ([mock](work/design/trip-editor-v2/mock.html), PNGs beside it). |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | PRs |
|---|---|---|---|---|---|---|---|---|---|
| 🟢 Small | <a id="f-027-t02"></a>F-027-T02 — Ask Bricks for what it lacks: an app-header nav and a stop row | — | 0 h | 0 h | Planned | `bricks:F-064-T02`, `bricks:F-007-T04` | — | bricks-adoption | [PR #82](https://github.com/voidbrain/hobo/pull/82) recorded; [PR #86](https://github.com/voidbrain/hobo/pull/86) recorded; [PR #88](https://github.com/voidbrain/hobo/pull/88) recorded; [PR #100](https://github.com/voidbrain/hobo/pull/100) recorded |
| 🟢 Small | <a id="f-027-t03"></a>F-027-T03 — Rebuild the trip editor form and stops list on Bricks | — | 0 h | 0 h | Planned | [F-010-T02](#f-010-t02) | [F-027-T04](#f-027-t04) | bricks-adoption | [PR #82](https://github.com/voidbrain/hobo/pull/82) recorded |
| 🟢 Small | <a id="f-027-t04"></a>F-027-T04 — Summary on bx-stat tiles beside a larger map | — | 0 h | 0 h | Planned | [F-027-T03](#f-027-t03) | — | bricks-adoption | [PR #82](https://github.com/voidbrain/hobo/pull/82) recorded |
| 🟢 Small | **Total** | — | 0 h (0 of 4 steps recorded) | 0 h | 1 of 4 completed | | | | |

<details><summary>Done steps (1)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-027-t01"></a>F-027-T01 — Owner approves the trip editor mock | — | 0 h | Completed | [PR #82](https://github.com/voidbrain/hobo/pull/82) recorded; [PR #83](https://github.com/voidbrain/hobo/pull/83) owner approval recorded |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-027.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-027-T01: [PR #82](https://github.com/voidbrain/hobo/pull/82) recorded; [PR #83](https://github.com/voidbrain/hobo/pull/83) owner approval recorded · F-027-T02: [PR #82](https://github.com/voidbrain/hobo/pull/82) recorded; [PR #86](https://github.com/voidbrain/hobo/pull/86) recorded; [PR #88](https://github.com/voidbrain/hobo/pull/88) recorded; [PR #100](https://github.com/voidbrain/hobo/pull/100) recorded · F-027-T03: [PR #82](https://github.com/voidbrain/hobo/pull/82) recorded · F-027-T04: [PR #82](https://github.com/voidbrain/hobo/pull/82) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-14 |
| Verification | Pending |
| Reviewed | 2026-12-15 |

</details>

---

### <a id="f-038"></a>[✨ F-038](#top)

**Hobo's service tells NERV what it is: name, version and last use**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔶 P2 | 🟢 Small | 0.5 h | — | — | 🤖 | — | — |

💻 **→** Next: F-038-T01 — The installed copy's file and the health answer (Planned).

| | |
|---|---|
| **Issue** | Owner 2026-12-22 in chat: "on nerv or standalone a dashboard to open apps? even run if npm not running?", then "launcher ok". NERV plans one Apps page (nerv:F-265) that starts, stops and opens each app without a terminal. Hobo's service (F-037, pull request 123) starts with the Mac and runs from its own copy; NERV cannot yet ask it which app and version answers. |
| **Reproduce** | Ask the service which app and version it is: no answer names them. |
| **Check** | The installed copy holds the small file that names the app, and the service answers with its id, version and last use; no place, trip or key is in either; the service stays always on. |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Areas | PRs |
|---|---|---|---|---|---|---|---|
| 🟢 Small | <a id="f-038-t01"></a>F-038-T01 — The installed copy's file and the health answer | 0.5 h | 0 h | 0.5 h | Planned | trips | [PR #127](https://github.com/voidbrain/hobo/pull/127) recorded |
| 🟢 Small | **Total** | 0.5 h | 0 h (0 of 1 steps recorded) | 0.5 h | 0 of 1 completed | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-038.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-038-T01: [PR #127](https://github.com/voidbrain/hobo/pull/127) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-22 |
| Verification | Pending |
| Reviewed | 2026-12-22 |

</details>

---

### <a id="f-002"></a>[✨ F-002](#top)

**Places: collect and organise**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔶 P2 | 🟢 Small | 0.25 h owner | — | — | — | 🧑‍🔧 | — |

🧑 **→** Next: [🧑‍🔧](manual-checks/places-and-trips.md#f-002-t04--place-location) F-002-T07 — Owner confirms place-location search and selection (Ready).

| | |
|---|---|
| **Issue** | Places are added at random as they are found, then organised. Each place has a name, description, images, category, tags, notes, a location and the time spent on site (2 h, half day or full day, queues and movement on site included). Deletion must not lose trip references. Data stays on the owner's own machine or base: a small Node 24 `server/` with SQLite (`node:sqlite`) that the Angular app talks to; it also serves the NERV MCP server (F-011), share links (F-008) and keeps API keys off the client. IndexedDB is at most an optional offline cache later. No hosted multi-user backend. |
| **Reproduce** | Before F-002-T06, deleting a place through the API also removed its matching trip stops, and the places page had no delete control. |
| **Check** | A place can be added with only a name, then edited to fill every field; an empty name shows an announced danger error and marks the field invalid; a missing OpenRouteService key is explained; the map-centre control requires zoom level 10; images are stored locally with GPS metadata stripped; places can be filtered and grouped by category and tag; deletion requires keyboard-operable confirmation and announces its result; a referenced place is refused with all trip names and its references stay intact; data survives a restart and never enters git. |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Areas | Who | PRs |
|---|---|---|---|---|---|---|:---:|---|
| 🟢 Small | <a id="f-002-t07"></a>F-002-T07 — Owner confirms place-location search and selection | 0 h | 0 h | 0 h agent + 0.25 h owner | Ready | trips | [🧑‍🔧](manual-checks/places-and-trips.md#f-002-t04--place-location) | [PR #47](https://github.com/voidbrain/hobo/pull/47) added at the 13.1.1 reconcile from the record's Procedure cue |
| 🟢 Small | **Total** | 12.5 h | 0 h (0 of 7 steps recorded) | 0.25 h owner | 6 of 7 completed | | | |

<details><summary>Done steps (6)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-002-t01"></a>F-002-T01 — Local store service and place model | 3 h | 0 h | Completed | [PR #5](https://github.com/voidbrain/hobo/pull/5) local store service and place model |
| — | <a id="f-002-t02"></a>F-002-T02 — Place list and form | 2.5 h | 0 h | Completed | [PR #23](https://github.com/voidbrain/hobo/pull/23) place list and form; [PR #26](https://github.com/voidbrain/hobo/pull/26) required-name error accessibility |
| — | <a id="f-002-t03"></a>F-002-T03 — Place images | 2 h | 0 h | Completed | [PR #7](https://github.com/voidbrain/hobo/pull/7) content-sniffed place image upload, size limit, EXIF/GPS stripping and thumbnail component |
| — | <a id="f-002-t04"></a>F-002-T04 — Place location | 2 h | 0 h | Completed | — |
| — | <a id="f-002-t05"></a>F-002-T05 — Categories and tags | 2 h | 0 h | Completed | [PR #28](https://github.com/voidbrain/hobo/pull/28) implemented |
| — | <a id="f-002-t06"></a>F-002-T06 — Delete a place | 1 h | 0 h | Completed | [PR #29](https://github.com/voidbrain/hobo/pull/29) implemented |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-002.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-002-T01: [PR #5](https://github.com/voidbrain/hobo/pull/5) local store service and place model; step review: 2026-11-25 design-reviewer (fresh context, Opus): no blockers; fixed a 500 on a malformed id escape (test first) and added a rollback to a failed migration. Project-only harness edits: package.json (type module, server scripts; npm test also runs the server tests) and a marked CI step. · F-002-T02: [PR #23](https://github.com/voidbrain/hobo/pull/23) place list and form; [PR #26](https://github.com/voidbrain/hobo/pull/26) required-name error accessibility · F-002-T03: [PR #7](https://github.com/voidbrain/hobo/pull/7) content-sniffed place image upload, size limit, EXIF/GPS stripping and thumbnail component; step review: 2026-11-26 Claude (Opus, fresh worktree) reviewed PR #7 written by Gemini. Fixed (test first): an upload announcing a Content-Length over 5 MB is now refused with 413 before its body is read. Added tests: a real decodable JPEG with a well-formed GPS EXIF IFD (stripped, scan data kept; also checked with macOS ImageIO: GPS present before, absent after, image still decodes), deleting a place unlinks its files, and image names that would leave the folder answer 404. · F-002-T05: [PR #28](https://github.com/voidbrain/hobo/pull/28) implemented · F-002-T06: [PR #29](https://github.com/voidbrain/hobo/pull/29) implemented · F-002-T07: [PR #47](https://github.com/voidbrain/hobo/pull/47) added at the 13.1.1 reconcile from the record's Procedure cue. — |
| Components | — |
| Decisions | — |
| Opened | 2026-11-25 |
| Verification | Pending |
| Reviewed | 2026-11-27 |

</details>

---

### <a id="f-007"></a>[✨ F-007](#top)

**Map provider adapter: Leaflet and OpenRouteService**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔶 P2 | 🟢 Small | 0.25 h owner | — | — | — | 🧑‍🔧 | — |

🧑 **→** Next: [🧑‍🔧](work/records/F-007.md) F-007-T04 — Owner adds an OpenRouteService key and checks a live route (Planned).

| | |
|---|---|
| **Issue** | Maps, routing, the distance/time matrix and geocoding go through one adapter, so providers can change. Start with Leaflet (OpenStreetMap tiles) and OpenRouteService (routing, matrix, geocoding and autocomplete, free key). Leg results are cached so what-if comparisons do not re-query. Routing and geocoding calls go through `server/`, which holds the key in git-ignored `server/config.local.json`; the key never reaches `public/` or the browser. |
| **Reproduce** | Copy `server/config.example.json` to `server/config.local.json`, set `openRouteServiceApiKey`, run `npm run server`, and call `POST http://127.0.0.1:4310/api/maps/route` with two invented `{ lat, lng }` points. |
| **Check** | One `MapProvider` interface; an OpenRouteService implementation tested against recorded fixtures; a Leaflet map component with attribution; a leg cache keyed by provider, profile, from and to; the key read only by `server/` from git-ignored `server/config.local.json`; a live route works with the owner's key. |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Areas | Who | PRs |
|---|---|---|---|---|---|---|:---:|---|
| 🟢 Small | <a id="f-007-t04"></a>F-007-T04 — Owner adds an OpenRouteService key and checks a live route | 0 h | 0 h | 0 h agent + 0.25 h owner | Planned | trips | [🧑‍🔧](work/records/F-007.md) | — |
| 🟢 Small | **Total** | 7.5 h | 0 h (0 of 5 steps recorded) | 0.25 h owner | 4 of 5 completed | | | |

<details><summary>Done steps (4)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-007-t01"></a>F-007-T01 — Adapter interface, local config and leg cache | 2 h | 0 h | Completed | [PR #8](https://github.com/voidbrain/hobo/pull/8) MapProvider adapter interface, local config without committed keys, and SQLite leg cache |
| — | <a id="f-007-t02"></a>F-007-T02 — Leaflet map component | 2 h | 0 h | Completed | [PR #12](https://github.com/voidbrain/hobo/pull/12) MapView: Leaflet, OSM tiles and attribution, markers and route lines from inputs, token classes |
| — | <a id="f-007-t03"></a>F-007-T03 — OpenRouteService provider | 3 h | 0 h | Completed | [PR #9](https://github.com/voidbrain/hobo/pull/9) OpenRouteService directions, matrix, geocode and autocomplete via server /api/maps, MapsApi client and recorded fixtures |
| — | <a id="f-007-t05"></a>F-007-T05 — One &#91;lng, lat&#93; pair parser and one point type for both routing providers | 0.5 h | 0 h | Completed | [PR #17](https://github.com/voidbrain/hobo/pull/17) plan; [PR #64](https://github.com/voidbrain/hobo/pull/64) implemented; awaiting CI |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-007.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-007-T01: [PR #8](https://github.com/voidbrain/hobo/pull/8) MapProvider adapter interface, local config without committed keys, and SQLite leg cache · F-007-T02: [PR #12](https://github.com/voidbrain/hobo/pull/12) MapView: Leaflet, OSM tiles and attribution, markers and route lines from inputs, token classes · F-007-T03: [PR #9](https://github.com/voidbrain/hobo/pull/9) OpenRouteService directions, matrix, geocode and autocomplete via server /api/maps, MapsApi client and recorded fixtures · F-007-T05: [PR #17](https://github.com/voidbrain/hobo/pull/17) plan; [PR #64](https://github.com/voidbrain/hobo/pull/64) implemented; awaiting CI. — |
| Components | — |
| Decisions | — |
| Opened | 2026-11-25 |
| Verification | Pending |
| Reviewed | 2026-11-27 |

</details>

---

### <a id="b-014"></a>[🐞 B-014](#top)

**The start page says there is nothing yet when places and trips exist**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔹 P3 | 🟢 Small | 0 h | — | — | 🤖 | — | — |

💻 **→** Next: B-014-T01 — The start page reflects the saved places and trips, failing test first (Implemented; verification pending).

| | |
|---|---|
| **Issue** | The start page is still the scaffold: it always shows "Nothing here yet: places come first" and a fixed list of times on site. Found 2026-12-22 in the rehearsal of F-037 with two places and one trip saved. |
| **Reproduce** | Save a place and a trip, open /. |
| **Check** | The start page shows or leads to the saved places and trips; the empty text appears only without data. |

**Steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Areas | PRs |
|---|---|---|---|---|---|---|---|
| 🟢 Small | <a id="b-014-t01"></a>B-014-T01 — The start page reflects the saved places and trips, failing test first | 0.5 h | 0 h | 0 h | Implemented; verification pending | trips | [PR #123](https://github.com/voidbrain/hobo/pull/123) recorded and fixed (from #124) |
| 🟢 Small | **Total** | 0.5 h | 0 h (0 of 1 steps recorded) | 0 h | 0 of 1 completed | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/B-014.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: B-014-T01: [PR #123](https://github.com/voidbrain/hobo/pull/123) recorded and fixed (from #124). — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-22 |
| Verification | Pending |
| Reviewed | 2026-12-22 |

</details>

---

### <a id="b-015"></a>[🐞 B-015](#top)

**Keyboard focus is lost after creating a place in the trip editor and after opening a trip**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔹 P3 | 🟢 Small | 0 h | — | — | 🤖 | — | — |

💻 **→** Next: B-015-T01 — Failing page test first, then keep focus after creating a place and after Edit (Implemented; verification pending).

| | |
|---|---|
| **Issue** | On Trips, focus falls to the page body when Create place and add stop succeeds (the button disables itself as the name field empties) and when Edit opens a saved trip (the pressed button leaves the page). A keyboard or screen-reader user loses their place. The same fault on Places was B-012. |
| **Reproduce** | At /trips, with the keyboard: open Edit on a saved trip and read document.activeElement: it is BODY. In the editor type a name in Add a place by name, Tab to Create place and add stop, press Enter: it is BODY again. Seen 2026-12-22 on main fc1933d in Chromium (F-003-T04). |
| **Check** | After Create place and add stop, focus is on Add a place by name; after Edit, focus is in the opened editor; both by keyboard in a browser. |

**Steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Areas | PRs |
|---|---|---|---|---|---|---|---|
| 🟢 Small | <a id="b-015-t01"></a>B-015-T01 — Failing page test first, then keep focus after creating a place and after Edit | — | 0 h | 0 h | Implemented; verification pending | trips | [PR #125](https://github.com/voidbrain/hobo/pull/125) recorded; [PR #126](https://github.com/voidbrain/hobo/pull/126) recorded |
| 🟢 Small | **Total** | — | 0 h (0 of 1 steps recorded) | 0 h | 0 of 1 completed | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/B-015.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: B-015-T01: [PR #125](https://github.com/voidbrain/hobo/pull/125) recorded; [PR #126](https://github.com/voidbrain/hobo/pull/126) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-22 |
| Verification | Pending |
| Reviewed | 2026-12-22 |

</details>

---

### <a id="f-013"></a>[✨ F-013](#top)

**Self-hosted routing and geocoding (later)**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔹 P3 | 🟢 Small | 0.5 h | — | — | 🤖 | — | — |

💻 **→** Next: F-013-T03 — Agent runs OSRM and Photon on the base (Planned).

| | |
|---|---|
| **Issue** | Later, routing and the matrix come from a self-hosted OSRM, and geocoding from Nominatim or Photon, on the owner's base, to drop the API key and quota. |
| **Reproduce** | — |
| **Check** | OSRM and Nominatim or Photon providers implement the adapter, pass the same fixture tests as OpenRouteService, and the owner's base serves them. When F-013-T02 adds the Nominatim or Photon geocoder, compare it with openbando's `src/app/services/geo.service.ts` geocode and `coarserQueries` (`core/geo.ts:170`): if both would import the same client, propose a first `geo` package in blocks (the Nominatim client with its rate policy, query coarsening, `parseLatLon` and one point type with `lng`/`lon` settled) through a coordination record; otherwise record the reason (trigger from the F-012 verdict, owner "ok to all" 2026-11-26). |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Areas | PRs |
|---|---|---|---|---|---|---|---|
| 🟢 Small | <a id="f-013-t03"></a>F-013-T03 — Agent runs OSRM and Photon on the base | 0.5 h | 0 h | 0.5 h | Planned | later | [PR #38](https://github.com/voidbrain/hobo/pull/38) owner check became agent work; [PR #112](https://github.com/voidbrain/hobo/pull/112) recorded |
| 🟢 Small | **Total** | 4.5 h | 0 h (0 of 3 steps recorded) | 0.5 h | 2 of 3 completed | | |

<details><summary>Done steps (2)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-013-t01"></a>F-013-T01 — OSRM provider | 2 h | 0 h | Completed | [PR #11](https://github.com/voidbrain/hobo/pull/11) OSRM route and matrix behind the MapProvider adapter, config-only base URL, recorded-fixture contract shared with ORS |
| — | <a id="f-013-t02"></a>F-013-T02 — Nominatim or Photon geocoding provider | 2 h | 0 h | Completed | [PR #70](https://github.com/voidbrain/hobo/pull/70) |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-013.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-013-T01: [PR #11](https://github.com/voidbrain/hobo/pull/11) OSRM route and matrix behind the MapProvider adapter, config-only base URL, recorded-fixture contract shared with ORS · F-013-T02: [PR #70](https://github.com/voidbrain/hobo/pull/70) · F-013-T03: [PR #38](https://github.com/voidbrain/hobo/pull/38) owner check became agent work; [PR #112](https://github.com/voidbrain/hobo/pull/112) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-11-25 |
| Verification | Pending |
| Reviewed | 2026-11-26 |

</details>

---

### <a id="f-020"></a>[✨ F-020](#top)

**Reconcile to the current 🦺 Harness release, with built backlog views**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔹 P3 | 🟢 Small | 1 h | — | — | 🤖 | — | — |

💻 **→** Next: F-020-T02 — Adopt docs/entities.json, the registry of shared concepts (Planned).

| | |
|---|---|
| **Issue** | 🦺 Harness F-140 (NERV owner 2026-12-10, "yes"): every project stops committing docs/BACKLOG.md and builds it on the backlog-views branch, so parallel PRs no longer conflict on it; this project is on Harness 10.27.0, and built views arrive with its reconcile. |
| **Reproduce** | `npm run check:freshness` reports the harness release behind. |
| **Check** | `F-020-T01`: reconciled to the release that ships project-harness:F-140-T01 (APPLY.md, Reconciling); docs/BACKLOG.md no longer tracked, ignored, and published on backlog-views; check:fast and the tests pass. |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Areas | PRs |
|---|---|---|---|---|---|---|---|
| 🟢 Small | <a id="f-020-t02"></a>F-020-T02 — Adopt docs/entities.json, the registry of shared concepts | — | 0 h | 1 h | Planned | maintenance | [PR #118](https://github.com/voidbrain/hobo/pull/118) recorded (scoped audit 2026-12-22) |
| 🟢 Small | **Total** | 3 h (1 of 2 steps) | 0 h (0 of 2 steps recorded) | 1 h | 1 of 2 completed | | |

<details><summary>Done steps (1)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-020-t01"></a>F-020-T01 — Reconcile to the current Harness release, with built backlog views | 3 h | 0 h | Completed | [PR #42](https://github.com/voidbrain/hobo/pull/42) recorded; [PR #43](https://github.com/voidbrain/hobo/pull/43) recorded; [PR #46](https://github.com/voidbrain/hobo/pull/46) recorded; [PR #47](https://github.com/voidbrain/hobo/pull/47) reconciled to 13.1.1: records as JSON, built views, required checks; UI baseline waits on project-harness:F-139-T04; audit.enforce stays off (audit overdue); [PR #51](https://github.com/voidbrain/hobo/pull/51) Harness 13.2.0; [PR #52](https://github.com/voidbrain/hobo/pull/52) Harness 14.0.0; [PR #54](https://github.com/voidbrain/hobo/pull/54) reconciliation sweep: implemented in part; [PR #58](https://github.com/voidbrain/hobo/pull/58) UI baseline moved to F-024-T02; [PR #111](https://github.com/voidbrain/hobo/pull/111) closing sweep 2026-12-16; [PR #116](https://github.com/voidbrain/hobo/pull/116) closing sweep 2026-12-21; [PR #118](https://github.com/voidbrain/hobo/pull/118) closing sweep 2026-12-22 |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-020.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-020-T01: [PR #42](https://github.com/voidbrain/hobo/pull/42) recorded; [PR #43](https://github.com/voidbrain/hobo/pull/43) recorded; [PR #46](https://github.com/voidbrain/hobo/pull/46) recorded; [PR #47](https://github.com/voidbrain/hobo/pull/47) reconciled to 13.1.1: records as JSON, built views, required checks; UI baseline waits on project-harness:F-139-T04; audit.enforce stays off (audit overdue); [PR #51](https://github.com/voidbrain/hobo/pull/51) Harness 13.2.0; [PR #52](https://github.com/voidbrain/hobo/pull/52) Harness 14.0.0; [PR #54](https://github.com/voidbrain/hobo/pull/54) reconciliation sweep: implemented in part; [PR #58](https://github.com/voidbrain/hobo/pull/58) UI baseline moved to F-024-T02; [PR #111](https://github.com/voidbrain/hobo/pull/111) closing sweep 2026-12-16; [PR #116](https://github.com/voidbrain/hobo/pull/116) closing sweep 2026-12-21; [PR #118](https://github.com/voidbrain/hobo/pull/118) closing sweep 2026-12-22 · F-020-T02: [PR #118](https://github.com/voidbrain/hobo/pull/118) recorded (scoped audit 2026-12-22). — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-10 |
| Verification | Pending |
| Reviewed | 2026-12-10 |

</details>

---

### <a id="f-035"></a>[✨ F-035](#top)

**A PR that changes only records skips the heavy CI steps**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔹 P3 | 🟢 Small | 1 h | `project-harness:F-164-T01` | — | ⏳ | — | — |

💻 **→** Next: F-035-T01 — A PR that changes only records skips the heavy CI steps (Planned).

| | |
|---|---|
| **Issue** | CI runs every step on every PR (1.7 min, 2 jobs, median of eight runs on 2026-12-22), also when only records changed: the verification planner is off here. Owner 2026-12-22 in chat, about running only the tests a change needs: "shouldnt have been already ??", then "on on all". |
| **Reproduce** | Open a PR that changes only docs/work/**: every test step runs. |
| **Check** | A records-only PR skips the heavy steps, says so in the job summary and still reports every check under its own name; any other change, a train, a push to main and a failed plan run everything. |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | PRs |
|---|---|---|---|---|---|---|---|---|---|
| 🟢 Small | <a id="f-035-t01"></a>F-035-T01 — A PR that changes only records skips the heavy CI steps | — | 0 h | 1 h | Planned | `project-harness:F-164-T01` | — | maintenance | [PR #117](https://github.com/voidbrain/hobo/pull/117) recorded |
| 🟢 Small | **Total** | — | 0 h (0 of 1 steps recorded) | 1 h | 0 of 1 completed | | | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-035.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-035-T01: [PR #117](https://github.com/voidbrain/hobo/pull/117) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-22 |
| Verification | Pending |
| Reviewed | 2026-12-22 |

</details>

---

### <a id="f-008"></a>[✨ F-008](#top)

**Share and export**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔹 P3 | 🟡 Medium | 2 h agent + 0.25 h owner | — | — | 🤖 | 🧑‍🔧 | — |

💻 **→** Next: F-008-T08 — Export GPX and KML from the trip editor (Planned).

| | |
|---|---|
| **Issue** | A trip can be exported (GPX and KML for navigation apps, PDF for print) and shared as a read-only link. There is no hosted backend, so how a share link is served is the owner's decision. |
| **Reproduce** | A trip cannot leave Hobo. |
| **Check** | GPX and KML files open in a GPX viewer and Google Earth with the stops and the route; a PDF itinerary lists days, stops, legs and totals; a read-only link shows the trip without editing. |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Areas | Who | PRs |
|---|---|---|---|---|---|---|:---:|---|
| 🟢 Small | <a id="f-008-t05"></a>F-008-T05 — Owner enables Tailscale Funnel for the share path | 0 h | 0 h | 0 h agent + 0.25 h owner | Planned | trips | [🧑‍🔧](work/records/F-008.md) | [PR #68](https://github.com/voidbrain/hobo/pull/68) recorded; [PR #111](https://github.com/voidbrain/hobo/pull/111) closing sweep 2026-12-16 |
| 🟡 Medium | <a id="f-008-t08"></a>F-008-T08 — Export GPX and KML from the trip editor | — | 0 h | 1.5 h | Planned | trips | 🤖 | [PR #115](https://github.com/voidbrain/hobo/pull/115) recorded (audit 2026-12-20) |
| 🟢 Small | <a id="f-008-t09"></a>F-008-T09 — Document the share listener and refresh the README status | — | 0 h | 0.5 h | Planned | trips | 🤖 | [PR #115](https://github.com/voidbrain/hobo/pull/115) recorded (audit 2026-12-20) |
| 🟡 Medium | **Total** | 8.25 h (7 of 9 steps) | 0 h (0 of 9 steps recorded) | 2 h agent + 0.25 h owner | 6 of 9 completed | | | |

<details><summary>Done steps (6)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-008-t01"></a>F-008-T01 — GPX and KML export | 2 h | 0 h | Completed | [PR #65](https://github.com/voidbrain/hobo/pull/65) implemented; awaiting CI |
| — | <a id="f-008-t02"></a>F-008-T02 — PDF itinerary | 2 h | 0 h | Completed | [PR #86](https://github.com/voidbrain/hobo/pull/86) recorded; [PR #107](https://github.com/voidbrain/hobo/pull/107) closing sweep 2026-12-16 |
| — | <a id="f-008-t03"></a>F-008-T03 — Owner decides how a read-only link is served | 0 h | 0 h | Completed | [PR #68](https://github.com/voidbrain/hobo/pull/68) owner decision recorded |
| — | <a id="f-008-t04"></a>F-008-T04 — Read-only share link | 2.5 h | 0 h | Completed | [PR #76](https://github.com/voidbrain/hobo/pull/76) implementation; [PR #111](https://github.com/voidbrain/hobo/pull/111) closing sweep 2026-12-16 |
| — | <a id="f-008-t06"></a>F-008-T06 — Share page shows a stop's notes | 0.25 h | 0 h | Completed | [PR #78](https://github.com/voidbrain/hobo/pull/78) implemented; [PR #107](https://github.com/voidbrain/hobo/pull/107) closing sweep 2026-12-16 |
| — | <a id="f-008-t07"></a>F-008-T07 — A private-notes field that is never shared | 1.5 h | 0 h | Completed | [PR #78](https://github.com/voidbrain/hobo/pull/78) recorded; [PR #86](https://github.com/voidbrain/hobo/pull/86) recorded; [PR #107](https://github.com/voidbrain/hobo/pull/107) closing sweep 2026-12-16 |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-008.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-008-T01: [PR #65](https://github.com/voidbrain/hobo/pull/65) implemented; awaiting CI · F-008-T02: [PR #86](https://github.com/voidbrain/hobo/pull/86) recorded; [PR #107](https://github.com/voidbrain/hobo/pull/107) closing sweep 2026-12-16 · F-008-T03: [PR #68](https://github.com/voidbrain/hobo/pull/68) owner decision recorded · F-008-T04: [PR #76](https://github.com/voidbrain/hobo/pull/76) implementation; [PR #111](https://github.com/voidbrain/hobo/pull/111) closing sweep 2026-12-16 · F-008-T05: [PR #68](https://github.com/voidbrain/hobo/pull/68) recorded; [PR #111](https://github.com/voidbrain/hobo/pull/111) closing sweep 2026-12-16 · F-008-T06: [PR #78](https://github.com/voidbrain/hobo/pull/78) implemented; [PR #107](https://github.com/voidbrain/hobo/pull/107) closing sweep 2026-12-16 · F-008-T07: [PR #78](https://github.com/voidbrain/hobo/pull/78) recorded; [PR #86](https://github.com/voidbrain/hobo/pull/86) recorded; [PR #107](https://github.com/voidbrain/hobo/pull/107) closing sweep 2026-12-16 · F-008-T08: [PR #115](https://github.com/voidbrain/hobo/pull/115) recorded (audit 2026-12-20) · F-008-T09: [PR #115](https://github.com/voidbrain/hobo/pull/115) recorded (audit 2026-12-20). — |
| Components | — |
| Decisions | — |
| Opened | 2026-11-25 |
| Verification | Pending |
| Reviewed | 2026-11-25 |

</details>

---

### <a id="f-009"></a>[✨ F-009](#top)

**Multi-user editing (deferred)**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔹 P3 | 🟢 Small | 0.25 h owner | — | — | — | — | 🤔 |

🧑 **→** Next: [🤔](work/records/F-009.md) F-009-T01 — Owner decides whether and when to plan multi-user editing (Planned).

| | |
|---|---|
| **Issue** | Editing a trip with others is wanted later, not now. It needs a hosted or shared backend, which Hobo deliberately does not have at first. |
| **Reproduce** | — |
| **Check** | The owner decides whether and when to build it, after share and export (F-008); then this record gets its step plan. |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Areas | Who |
|---|---|---|---|---|---|---|:---:|
| 🟢 Small | <a id="f-009-t01"></a>F-009-T01 — Owner decides whether and when to plan multi-user editing | 0 h | 0 h | 0 h agent + 0.25 h owner | Planned | later | [🤔](work/records/F-009.md) |
| 🟢 Small | **Total** | 0 h | 0 h (0 of 1 steps recorded) | 0.25 h owner | 0 of 1 completed | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-009.md)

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

### <a id="f-019"></a>[✨ F-019](#top)

**Backup schedule, off-host copy and restore drill for Hobo server data**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔹 P3 | 🟢 Small | 0.5 h owner | — | — | — | 🧑‍🔧 | — |

🧑 **→** Next: [🧑‍🔧](DESIGN.md#backup) F-019-T03 — Owner: run one restore drill from an off-host Hobo backup (Planned).

| | |
|---|---|
| **Issue** | Hobo stores places, trips, settings and locally saved place images in a Node 24 SQLite database and image directory under `server/data/` (`server/store.ts`, `server/images.ts`). Unlike `𖣂 nerv:F-062`, `🪴 Grover:F-026` and `🚁 FPVBuddy:F-016`, Hobo has no backup command, scheduled snapshot, off-host copy or restore drill; losing the host disk loses saved places, trips and place images. Found during the solution-wide backup inventory (`🚦 coordinator:F-021-T01`). |
| **Reproduce** | Search `server/` and `package.json` for backup, snapshot or `VACUUM INTO`: none exists. |
| **Check** | A consistent SQLite + place-images backup command with retention and an automated restore test (`F-019-T01`); an owner-chosen off-host copy destination and schedule (`F-019-T02`); and one owner restore drill onto a fresh directory proving places, trips and images come back intact (`F-019-T03`). |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Areas | Who | PRs |
|---|---|---|---|---|---|---|:---:|---|
| 🟢 Small | <a id="f-019-t03"></a>F-019-T03 — Owner: run one restore drill from an off-host Hobo backup | — | 0 h | 0.5 h owner | Planned | maintenance | [🧑‍🔧](DESIGN.md#backup) | [PR #34](https://github.com/voidbrain/hobo/pull/34) plan |
| 🟢 Small | **Total** | 2.5 h (2 of 3 steps) | 0 h (0 of 3 steps recorded) | 0.5 h owner | 2 of 3 completed | | | |

<details><summary>Done steps (2)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-019-t01"></a>F-019-T01 — Backup command and automated restore test for SQLite store and place images | 1.5 h | 0 h | Completed | [PR #34](https://github.com/voidbrain/hobo/pull/34) plan; [PR #72](https://github.com/voidbrain/hobo/pull/72) |
| — | <a id="f-019-t02"></a>F-019-T02 — Scheduled local snapshot and off-host copy configuration | 1 h | 0 h | Completed | [PR #34](https://github.com/voidbrain/hobo/pull/34) plan; [PR #87](https://github.com/voidbrain/hobo/pull/87) recorded; [PR #110](https://github.com/voidbrain/hobo/pull/110) derived closing 2026-12-16 |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-019.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-019-T01: [PR #34](https://github.com/voidbrain/hobo/pull/34) plan; [PR #72](https://github.com/voidbrain/hobo/pull/72) · F-019-T02: [PR #34](https://github.com/voidbrain/hobo/pull/34) plan; [PR #87](https://github.com/voidbrain/hobo/pull/87) recorded; [PR #110](https://github.com/voidbrain/hobo/pull/110) derived closing 2026-12-16 · F-019-T03: [PR #34](https://github.com/voidbrain/hobo/pull/34) plan. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-02 |
| Verification | Pending |
| Reviewed | 2026-12-02 |

</details>

---

### <a id="f-021"></a>[✨ F-021](#top)

**Rotation date for the OpenRouteService key**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔹 P3 | 🟢 Small | 0.25 h agent + 0.5 h owner | — | — | ⏳ | 🧑‍🔧 | — |

🧑 **→** Next: [🧑‍🔧](work/records/F-021.md) F-021-T01 — Owner reads the key's creation date and rotates the OpenRouteService key (Planned).

| | |
|---|---|
| **Issue** | The local server reads the OpenRouteService API key (routing and place search) from openRouteServiceApiKey in the git-ignored server/config.local.json, or HOBO_ORS_API_KEY; no file records when it was created or last rotated, and nothing reminds anyone to rotate it (coordinator CREDENTIALS: last rotation unknown; 2026-12-13 gap review proposal 16, repeats H4, accepted by the owner in chat, "accept all") |
| **Reproduce** | git grep -n -i rotat -- docs README.md server finds no rotation date; the setting was added 2026-11-26 (F-007-T01, e38ef17) |
| **Check** | The OpenRouteService key's last rotation date is recorded in this record, and the next rotation is an owner step with notBefore 90 days after it, so check:freshness names it when it is due |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | Who | PRs |
|---|---|---|---|---|---|---|---|---|:---:|---|
| 🟢 Small | <a id="f-021-t01"></a>F-021-T01 — Owner reads the key's creation date and rotates the OpenRouteService key | — | 0 h | 0 h agent + 0.25 h owner | Planned | — | [F-021-T02](#f-021-t02) | maintenance | [🧑‍🔧](work/records/F-021.md) | [PR #50](https://github.com/voidbrain/hobo/pull/50) 2026-12-13 gap review proposals 16 |
| 🟢 Small | <a id="f-021-t02"></a>F-021-T02 — Record the rotation date and move the next reminder | — | 0 h | 0.25 h | Planned | [F-021-T01](#f-021-t01) | [F-021-T03](#f-021-t03) | maintenance | ⏳ 🤖 | [PR #50](https://github.com/voidbrain/hobo/pull/50) 2026-12-13 gap review proposals 16 |
| 🟢 Small | <a id="f-021-t03"></a>F-021-T03 — Owner rotates the OpenRouteService key again (90-day reminder) | — | 0 h | 0 h agent + 0.25 h owner | Planned | [F-021-T02](#f-021-t02), not before 2027-03-13 | — | maintenance | ⏳ 🧑‍🔧 | [PR #50](https://github.com/voidbrain/hobo/pull/50) 2026-12-13 gap review proposals 16 |
| 🟢 Small | **Total** | — | 0 h (0 of 3 steps recorded) | 0.25 h agent + 0.5 h owner | 0 of 3 completed | | | | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-021.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-021-T01: [PR #50](https://github.com/voidbrain/hobo/pull/50) 2026-12-13 gap review proposals 16 · F-021-T02: [PR #50](https://github.com/voidbrain/hobo/pull/50) 2026-12-13 gap review proposals 16 · F-021-T03: [PR #50](https://github.com/voidbrain/hobo/pull/50) 2026-12-13 gap review proposals 16. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-13 |
| Verification | Pending |
| Reviewed | 2026-12-13 |

</details>

---

### <a id="f-014"></a>[✨ F-014](#top)

**Google Maps place data (optional, later)**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔹 P3 | 🟡 Medium | 2 h agent + 0.25 h owner | — | — | ⏳ | — | 🤔 |

🧑 **→** Next: [🤔](work/records/F-014.md) F-014-T01 — Owner decides whether to add Google place data (Ready).

| | |
|---|---|
| **Issue** | Google Maps could enrich places (opening hours, photos, ratings) later. Optional: it brings a paid key and terms of use. |
| **Reproduce** | — |
| **Check** | The owner decides; if yes, a Google place-details provider sits behind the adapter and only enriches places. |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | Who |
|---|---|---|---|---|---|---|---|---|:---:|
| 🟢 Small | <a id="f-014-t01"></a>F-014-T01 — Owner decides whether to add Google place data | 0 h | 0 h | 0 h agent + 0.25 h owner | Ready | — | [F-014-T02](#f-014-t02) | later | [🤔](work/records/F-014.md) |
| 🟡 Medium | <a id="f-014-t02"></a>F-014-T02 — Google place-details provider | 2 h | 0 h | 2 h | Planned | [F-014-T01](#f-014-t01) | — | later | ⏳ 🤖 |
| 🟡 Medium | **Total** | 2 h | 0 h (0 of 2 steps recorded) | 2 h agent + 0.25 h owner | 0 of 2 completed | | | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-014.md)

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

## Other changes

**Plan revision, 2026-11-25 (fresh review relayed by the coordinator).** Storage is a small Node 24 `server/` with SQLite that the app talks to (IndexedDB only as an optional offline cache later); the OpenRouteService key lives in git-ignored `server/` config, never in `public/`; F-007-T01 now waits on F-002-T01; F-011-T01 also waits on F-003-T01 and F-004-T02; F-008-T04 on F-003-T01 and F-004-T03. Estimates unchanged.

**Reconciliation log:** [docs/archive/reconciliation-2026.md](archive/reconciliation-2026.md). Latest: 2026-11-27 against main `cea3294` (#30 merged green; F-003-T02 verified; F-003-T03 ready; F-002-T04 location walkthrough remains pending).

## How to use this file

| Status | Requirements | Next statuses and conditions | Priority cue |
|---|---|---|---|
| **🔴 Open** | Reproducible bug or agreed capability; scope and next action recorded. | - **Investigate** if cause/scope is uncertain<br>- **Implemented** when code is complete<br>- **Blocked** if a named dependency prevents progress<br>- **Closed** if cancelled/superseded, with reason. | Coloured |
| **🟠 Investigate** | Report and unanswered question recorded; next diagnostic identified. | - **Open** when scope/cause is established<br>- **Implemented** when fixed<br>- **Blocked** if evidence/dependency is unavailable<br>- **Closed** if duplicate/not reproducible after documented investigation, with reason. | Coloured |
| **🟡 Implemented** | Code exists; required verification remains pending. | - **Verified** when all acceptance checks pass (automated ones: the merged PR's green CI run)<br>- Open or Investigate if a check fails<br>- **Blocked** if a required check cannot proceed. | Coloured |
| **🟢 Verified** | All acceptance checks passed; date, method and evidence recorded, including human/device checks when required. | - **Closed** when no action remains and resolution is recorded<br>- **Open** or **Investigate** if new evidence invalidates verification. Do not leave completed items here indefinitely. | Coloured |
| **🟣 Blocked** | Specific blocker, affected work/check and resume condition recorded. | - Return to **Open**, **Investigate** or **Implemented** when unblocked<br>- **Verified** only after all checks pass<br>- **Closed** if cancelled/superseded, with reason. | Grey ◻️ |
| **🔵 Closed** | Resolution recorded and item archived. | - **Open** or **Investigate** if reopened by new evidence<br>Retain ID, original Opened date and historical closure record. | Grey ◻️ |

Follow [Backlog rules](BACKLOG-RULES.md) for updating records, reconciling PR/CI evidence, stale-state review, closure/archiving, human dependencies and table validation. Preserve stable IDs and existing user edits.

Each item shows its ID and title, a summary table (status with its colour, priority, effort size; with source-owned records also remaining time, Depends on, Unlocks and Procedures and Decisions, 🧑 where the record or one of its ready steps waits on that kind of human action), the human or next action, and Issue / Reproduce / Check. Expand the closed details for next actions, estimate rationale, PR history, dates and verification. Effort, from the remaining agent hours (owner time apart): 🟢 Small ≤1 h · 🟡 Medium ≤4 h · 🔴 Large ≤8 h · 🟣 Very large more; work still estimated in days: 🟢 Small ≤1 day · 🟡 Medium 2–3 days · 🔴 Large ≥4 days. Status and verification evidence describe progress; effort is an estimate of work still required. A `---` line ends every item.
