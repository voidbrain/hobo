# <a id="top"></a>Hobo backlog

Current work ledger, reviewed 14 December 2026 against main `4de50f5`. Reconciliation sweep: PRs #54–#62 green. Generated from [record sources](work/records) and [steps](work/tasks) by `npm run work:build`: edit those, not this file. [Rules](BACKLOG-RULES.md) · [Archive](archive/README.md) · [Reading the records](#how-to-use-this-file).

<!-- totals:start -->
**Remaining effort:** 39 h agent + 2.25 h owner across 45 open steps of 20 features and 4 other records. 0.75 h of actual effort recorded on 1 step. Generated from the task files.
<!-- totals:end -->

## Work items

Bugs (B-) and features (F-) in one list, in work-queue order. Steps: `effort` = remaining agent time (🟢 up to 1 h · 🟡 4 h · 🔴 8 h · 🟣 more); `h` = agent hours, owner time apart; a step status is not the record's acceptance.

### <a id="b-001"></a>[🐞 B-001](#top)

**Place search fails: OpenRouteService moved to api.heigit.org**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔺 P1 | 🟢 Small | 0.5 h | — | — | 🤖 | — | — |

💻 **→** Next: B-001-T02 — Agent searches Treviso and checks a live route (Implemented; verification pending).

| | |
|---|---|
| **Issue** | Owner walkthrough 2026-11-28: searching `Treviso` showed "Could not search for places" although the OpenRouteService key was set. Cause: HeiGIT retired `api.openrouteservice.org` on 2026-11-24 ([notice](https://ask.openrouteservice.org/t/deprecating-api-openrouteservice-org-in-favour-of-api-heigit-org/7912)); every call there answers HTTP 410, so search, routes and matrices all failed. The page also hid the server's reason behind a generic message. |
| **Reproduce** | Before the fix, with the key set: `npm run server`, then `curl "http://127.0.0.1:4310/api/maps/autocomplete?q=Treviso"` answers `{"code":"upstream_error","errors":["OpenRouteService refused the request (status 410)."]}`; without a key, `curl -i https://api.openrouteservice.org/geocode/search?text=x` answers 410 "Deprecated HeiGIT API URL". Owner re-check: [manual check](manual-checks/places-and-trips.md#b-001--place-search-after-the-openrouteservice-move). |
| **Check** | The server calls `https://api.heigit.org/openrouteservice/v2/…` for routes and matrices and `https://api.heigit.org/pelias/v1/search` and `/autocomplete` for search; a 410 says the address is gone and names `openRouteServiceBaseUrl`; a failed search shows the server's reason after "Could not search for places:"; with the owner's key, searching Treviso lists results and a live route works. |

**Steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Areas | PRs |
|---|---|---|---|---|---|---|---|
| 🟢 Small | <a id="b-001-t02"></a>B-001-T02 — Agent searches Treviso and checks a live route | 0.5 h | 0 h | 0.5 h | Implemented; verification pending | trips | [PR #38](https://github.com/voidbrain/hobo/pull/38) owner check became agent work; [PR #86](https://github.com/voidbrain/hobo/pull/86) recorded |
| 🟢 Small | **Total** | 1.5 h | 0 h (0 of 2 steps recorded) | 0.5 h | 1 of 2 completed | | |

<details><summary>Done steps (1)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="b-001-t01"></a>B-001-T01 — Call OpenRouteService at api.heigit.org and show why a search failed | 1 h | 0 h | Completed | — |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/B-001.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: B-001-T02: [PR #38](https://github.com/voidbrain/hobo/pull/38) owner check became agent work; [PR #86](https://github.com/voidbrain/hobo/pull/86) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-02 |
| Verification | Pending |
| Reviewed | 2026-12-02 |

</details>

---

### <a id="f-003"></a>[✨ F-003](#top)

**Trips: dates, start and end, stops**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔶 P2 | 🟢 Small | 0 h | — | — | — | — | — |

💻 **→** Next: all steps closed; verify and close the record.

| | |
|---|---|
| **Issue** | A trip has dates (a single day or several), a start and an end (home by default) and stops, picked from places or added on the fly. |
| **Reproduce** | There is no trip yet. |
| **Check** | A trip can be created for one or more days; from and to default to the home set in settings and can be changed; stops are picked from places or created on the fly (which adds a place); stops can be reordered and moved between days. |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | PRs |
|---|---|---|---|---|---|---|
| 🟢 Small | **Total** | 7 h | 0.75 h (1 of 3 steps recorded) | 0 h | 3 of 3 completed | |

<details><summary>Done steps (3)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-003-t01"></a>F-003-T01 — Trip model and API | 2 h | 0 h | Completed | [PR #6](https://github.com/voidbrain/hobo/pull/6) trip model, pure helpers, SQLite persistence, home settings and trips API |
| 🟢 Small | <a id="f-003-t02"></a>F-003-T02 — Trip editor | 3 h | 0.75 h (measured) | Verified | — |
| — | <a id="f-003-t03"></a>F-003-T03 — Reorder stops and move them between days | 2 h | 0 h | Completed | — |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-003.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-003-T01: [PR #6](https://github.com/voidbrain/hobo/pull/6) trip model, pure helpers, SQLite persistence, home settings and trips API; step review: 2026-11-26 Claude (Opus, fresh worktree) reviewed PR #6 written by Gemini: no blockers. Added API tests for 400/404/405 answers, unknown home and endpoint places, a single day with no home, time-zone independence across a daylight-saving change, and clearing a deleted place from home and trip endpoints; documented that dates carry no time zone and that shrinking a trip drops stops outside the new range.. — |
| Components | — |
| Decisions | — |
| Opened | 2026-11-25 |
| Verification | Pending |
| Reviewed | 2026-11-27 |

</details>

---

### <a id="f-004"></a>[✨ F-004](#top)

**Routing totals per leg, per day and per trip**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔶 P2 | 🟢 Small | 1 h | — | — | 🤖 | — | — |

💻 **→** Next: F-004-T04 — Trip editor map without the map-centre picker; browser check of the summary and route (Implemented; verification pending).

| | |
|---|---|
| **Issue** | For a trip, Hobo shows km and time per leg and in total, filtered by one day, several days or the whole trip. Time is A→B travel + time at B + B→C travel and so on; home and the end point have no stay. |
| **Reproduce** | A trip with stops shows no distance or time. |
| **Check** | Each leg shows km and travel time; each day and the selected days show km, travel time, time on site and total; the whole trip shows the same; numbers match a hand calculation on an invented trip. |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Areas | PRs |
|---|---|---|---|---|---|---|---|
| 🟢 Small | <a id="f-004-t04"></a>F-004-T04 — Trip editor map without the map-centre picker; browser check of the summary and route | 1 h | 0 h | 1 h | Implemented; verification pending | trips | [PR #80](https://github.com/voidbrain/hobo/pull/80) implemented; awaiting CI; screenshot with the owner |
| 🟢 Small | **Total** | 6.5 h | 0 h (0 of 4 steps recorded) | 1 h | 3 of 4 completed | | |

<details><summary>Done steps (3)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-004-t01"></a>F-004-T01 — Pure totals | 1.5 h | 0 h | Completed | [PR #4](https://github.com/voidbrain/hobo/pull/4) pure route totals in src/app/core/route-totals.ts |
| — | <a id="f-004-t02"></a>F-004-T02 — Legs through the adapter | 2 h | 0 h | Completed | [PR #67](https://github.com/voidbrain/hobo/pull/67) implemented; started by a NERV API job; [PR #79](https://github.com/voidbrain/hobo/pull/79) closing sweep 2026-12-14 |
| — | <a id="f-004-t03"></a>F-004-T03 — Day filter, summary and route on the map | 2 h | 0 h | Completed | [PR #69](https://github.com/voidbrain/hobo/pull/69) implemented; started by a NERV API job, reworked by a steward |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-004.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-004-T01: [PR #4](https://github.com/voidbrain/hobo/pull/4) pure route totals in src/app/core/route-totals.ts · F-004-T02: [PR #67](https://github.com/voidbrain/hobo/pull/67) implemented; started by a NERV API job; [PR #79](https://github.com/voidbrain/hobo/pull/79) closing sweep 2026-12-14 · F-004-T03: [PR #69](https://github.com/voidbrain/hobo/pull/69) implemented; started by a NERV API job, reworked by a steward · F-004-T04: [PR #80](https://github.com/voidbrain/hobo/pull/80) implemented; awaiting CI; screenshot with the owner. — |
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
| 🟢 Small | <a id="f-002-t05"></a>F-002-T05 — Categories and tags | 2 h | 0 h | Verified | — |
| 🟢 Small | <a id="f-002-t06"></a>F-002-T06 — Delete a place | 1 h | 0 h | Verified | — |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-002.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-002-T01: [PR #5](https://github.com/voidbrain/hobo/pull/5) local store service and place model; step review: 2026-11-25 design-reviewer (fresh context, Opus): no blockers; fixed a 500 on a malformed id escape (test first) and added a rollback to a failed migration. Project-only harness edits: package.json (type module, server scripts; npm test also runs the server tests) and a marked CI step. · F-002-T02: [PR #23](https://github.com/voidbrain/hobo/pull/23) place list and form; [PR #26](https://github.com/voidbrain/hobo/pull/26) required-name error accessibility · F-002-T03: [PR #7](https://github.com/voidbrain/hobo/pull/7) content-sniffed place image upload, size limit, EXIF/GPS stripping and thumbnail component; step review: 2026-11-26 Claude (Opus, fresh worktree) reviewed PR #7 written by Gemini. Fixed (test first): an upload announcing a Content-Length over 5 MB is now refused with 413 before its body is read. Added tests: a real decodable JPEG with a well-formed GPS EXIF IFD (stripped, scan data kept; also checked with macOS ImageIO: GPS present before, absent after, image still decodes), deleting a place unlinks its files, and image names that would leave the folder answer 404. · F-002-T07: [PR #47](https://github.com/voidbrain/hobo/pull/47) added at the 13.1.1 reconcile from the record's Procedure cue. — |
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

### <a id="f-008"></a>[✨ F-008](#top)

**Share and export**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔹 P3 | 🔴 Large | 6.25 h agent + 0.25 h owner | — | [F-009-T01](#f-009-t01) | 🤖 | ⏳ 🧑‍🔧 | — |

💻 **→** Next: F-008-T02 — PDF itinerary (Implemented; verification pending).

| | |
|---|---|
| **Issue** | A trip can be exported (GPX and KML for navigation apps, PDF for print) and shared as a read-only link. There is no hosted backend, so how a share link is served is the owner's decision. |
| **Reproduce** | A trip cannot leave Hobo. |
| **Check** | GPX and KML files open in a GPX viewer and Google Earth with the stops and the route; a PDF itinerary lists days, stops, legs and totals; a read-only link shows the trip without editing. |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | Who | PRs |
|---|---|---|---|---|---|---|---|---|:---:|---|
| 🟡 Medium | <a id="f-008-t02"></a>F-008-T02 — PDF itinerary | 2 h | 0 h | 2 h | Implemented; verification pending | — | — | trips | 🤖 | [PR #86](https://github.com/voidbrain/hobo/pull/86) recorded |
| 🟡 Medium | <a id="f-008-t04"></a>F-008-T04 — Read-only share link | 2.5 h | 0 h | 2.5 h | Implemented; verification pending | — | [F-008-T05](#f-008-t05), [F-008-T06](#f-008-t06), [F-009-T01](#f-009-t01) | trips | 🤖 | [PR #76](https://github.com/voidbrain/hobo/pull/76) implementation |
| 🟢 Small | <a id="f-008-t06"></a>F-008-T06 — Share page shows a stop's notes | 0.25 h | 0 h | 0.25 h | Implemented; verification pending | [F-008-T04](#f-008-t04) | [F-008-T07](#f-008-t07) | trips | 🤖 | [PR #78](https://github.com/voidbrain/hobo/pull/78) implemented |
| 🟡 Medium | <a id="f-008-t07"></a>F-008-T07 — A private-notes field that is never shared | 1.5 h | 0 h | 1.5 h | Implemented; verification pending | [F-008-T06](#f-008-t06) | — | trips | 🤖 | [PR #78](https://github.com/voidbrain/hobo/pull/78) recorded; [PR #86](https://github.com/voidbrain/hobo/pull/86) recorded |
| 🟢 Small | <a id="f-008-t05"></a>F-008-T05 — Owner enables Tailscale Funnel for the share path | 0 h | 0 h | 0 h agent + 0.25 h owner | Planned | [F-008-T04](#f-008-t04) | — | trips | ⏳ 🧑‍🔧 | [PR #68](https://github.com/voidbrain/hobo/pull/68) recorded |
| 🔴 Large | **Total** | 8.25 h | 0 h (0 of 7 steps recorded) | 6.25 h agent + 0.25 h owner | 2 of 7 completed | | | | | |

<details><summary>Done steps (2)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-008-t01"></a>F-008-T01 — GPX and KML export | 2 h | 0 h | Completed | [PR #65](https://github.com/voidbrain/hobo/pull/65) implemented; awaiting CI |
| — | <a id="f-008-t03"></a>F-008-T03 — Owner decides how a read-only link is served | 0 h | 0 h | Completed | [PR #68](https://github.com/voidbrain/hobo/pull/68) owner decision recorded |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-008.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-008-T01: [PR #65](https://github.com/voidbrain/hobo/pull/65) implemented; awaiting CI · F-008-T02: [PR #86](https://github.com/voidbrain/hobo/pull/86) recorded · F-008-T03: [PR #68](https://github.com/voidbrain/hobo/pull/68) owner decision recorded · F-008-T04: [PR #76](https://github.com/voidbrain/hobo/pull/76) implementation · F-008-T05: [PR #68](https://github.com/voidbrain/hobo/pull/68) recorded · F-008-T06: [PR #78](https://github.com/voidbrain/hobo/pull/78) implemented · F-008-T07: [PR #78](https://github.com/voidbrain/hobo/pull/78) recorded; [PR #86](https://github.com/voidbrain/hobo/pull/86) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-11-25 |
| Verification | Pending |
| Reviewed | 2026-11-25 |

</details>

---

### <a id="f-011"></a>[✨ F-011](#top)

**NERV integration: MCP server for places, trips and totals**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔹 P3 | 🟣 Very large | 8.75 h | — | [F-018-T01](#f-018-t01), [F-018-T05](#f-018-t05) | 🤖 | — | — |

💻 **→** Next: F-011-T01 — MCP endpoint in the local service (Implemented; verification pending).

| | |
|---|---|
| **Issue** | NERV should read Hobo the way it reads Grover's hub: an MCP server exposing places, trips and route totals. |
| **Reproduce** | NERV cannot see Hobo. |
| **Check** | The local service exposes an MCP endpoint with read tools (list places, get a trip, route totals for a trip, a day or the whole trip); an end-to-end test lists and calls the tools; NERV answers a question about a trip from chat. |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | PRs |
|---|---|---|---|---|---|---|---|---|---|
| 🟡 Medium | <a id="f-011-t01"></a>F-011-T01 — MCP endpoint in the local service | 2.5 h | 0 h | 2.5 h | Implemented; verification pending | — | [F-011-T02](#f-011-t02), [F-011-T03](#f-011-t03), [F-011-T04](#f-011-t04), [F-018-T01](#f-018-t01) | trips | [PR #77](https://github.com/voidbrain/hobo/pull/77) implemented; awaiting CI |
| 🟢 Small | <a id="f-011-t02"></a>F-011-T02 — Agent connects Hobo to NERV and checks it from chat | 0.5 h | 0 h | 0.5 h | Implemented; verification pending | [F-011-T01](#f-011-t01) | — | trips | [PR #38](https://github.com/voidbrain/hobo/pull/38) owner check became agent work; [PR #86](https://github.com/voidbrain/hobo/pull/86) recorded; [PR #102](https://github.com/voidbrain/hobo/pull/102) agent check done |
| 🟡 Medium | <a id="f-011-t03"></a>F-011-T03 — Gauntlet cases for the MCP tools (hobo-v1), Italian and English | 1.75 h | 0 h | 1.75 h | Implemented; verification pending | [F-011-T01](#f-011-t01) | [F-018-T05](#f-018-t05) | trips | [PR #17](https://github.com/voidbrain/hobo/pull/17) plan; [PR #86](https://github.com/voidbrain/hobo/pull/86) recorded |
| 🟡 Medium | <a id="f-011-t04"></a>F-011-T04 — MCP trip&#95;totals: bounded, deduplicated leg routing and clear tool errors (review of F-011-T01) | — | 0 h | 2 h | Implemented; verification pending | [F-011-T01](#f-011-t01) | — | trips | [PR #86](https://github.com/voidbrain/hobo/pull/86) recorded |
| 🟡 Medium | <a id="f-011-t05"></a>F-011-T05 — list&#95;places tells whether a place has an image (imageCount, first image URL) | — | 0 h | 2 h | Implemented; verification pending | — | — | trips | [PR #92](https://github.com/voidbrain/hobo/pull/92) recorded |
| 🟣 Very large | **Total** | 4.75 h (3 of 5 steps) | 0 h (0 of 5 steps recorded) | 8.75 h | 0 of 5 completed | | | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-011.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-011-T01: [PR #77](https://github.com/voidbrain/hobo/pull/77) implemented; awaiting CI · F-011-T02: [PR #38](https://github.com/voidbrain/hobo/pull/38) owner check became agent work; [PR #86](https://github.com/voidbrain/hobo/pull/86) recorded; [PR #102](https://github.com/voidbrain/hobo/pull/102) agent check done · F-011-T03: [PR #17](https://github.com/voidbrain/hobo/pull/17) plan; [PR #86](https://github.com/voidbrain/hobo/pull/86) recorded · F-011-T04: [PR #86](https://github.com/voidbrain/hobo/pull/86) recorded · F-011-T05: [PR #92](https://github.com/voidbrain/hobo/pull/92) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-11-25 |
| Verification | Pending |
| Reviewed | 2026-11-27 |

</details>

---

### <a id="b-004"></a>[🐞 B-004](#top)

**Header links render as "PlacesTrips" with no gap**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔹 P3 | 🟢 Small | 0 h | — | — | 🤖 | — | — |

💻 **→** Next: B-004-T01 — Failing layout spec, then a gap between the header links (Implemented; verification pending).

| | |
|---|---|
| **Issue** | The two links in the header nav are inline anchors with no gap, so they read as one word. |
| **Reproduce** | Seen in the trip editor at 1440 px (`npm start`, open Trips, edit a trip); the failing spec in `e2e/layout.spec.ts` reproduces it. |
| **Check** | The Places and Trips links in the header have a visible gap (at least 8 px) between them. Test: `e2e/layout.spec.ts`. |

**Steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Areas | PRs |
|---|---|---|---|---|---|---|---|
| 🟢 Small | <a id="b-004-t01"></a>B-004-T01 — Failing layout spec, then a gap between the header links | — | 0 h | 0 h | Implemented; verification pending | trips | [PR #81](https://github.com/voidbrain/hobo/pull/81) recorded |
| 🟢 Small | **Total** | — | 0 h (0 of 1 steps recorded) | 0 h | 0 of 1 completed | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/B-004.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: B-004-T01: [PR #81](https://github.com/voidbrain/hobo/pull/81) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-14 |
| Verification | Pending |
| Reviewed | 2026-12-14 |

</details>

---

### <a id="b-005"></a>[🐞 B-005](#top)

**Trip editor Summary has a large empty space above its totals**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔹 P3 | 🟢 Small | 0 h | — | — | 🤖 | — | — |

💻 **→** Next: B-005-T01 — Failing layout spec, then a one-column Summary (Implemented; verification pending).

| | |
|---|---|
| **Issue** | The form's rule that puts every fieldset in column 2 also applied to the Days-to-show fieldset inside the Summary, so the Summary became two columns: the totals sat in column 1 below the heading, stretched to the height of the map beside them. |
| **Reproduce** | Seen in the trip editor at 1440 px (`npm start`, open Trips, edit a trip); the failing spec in `e2e/layout.spec.ts` reproduces it. |
| **Check** | The Summary is one column: heading, days box, totals and map share one left edge. Test: `e2e/layout.spec.ts`. |

**Steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Areas | PRs |
|---|---|---|---|---|---|---|---|
| 🟢 Small | <a id="b-005-t01"></a>B-005-T01 — Failing layout spec, then a one-column Summary | — | 0 h | 0 h | Implemented; verification pending | trips | [PR #81](https://github.com/voidbrain/hobo/pull/81) recorded |
| 🟢 Small | **Total** | — | 0 h (0 of 1 steps recorded) | 0 h | 0 of 1 completed | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/B-005.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: B-005-T01: [PR #81](https://github.com/voidbrain/hobo/pull/81) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-14 |
| Verification | Pending |
| Reviewed | 2026-12-14 |

</details>

---

### <a id="f-009"></a>[✨ F-009](#top)

**Multi-user editing (deferred)**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔹 P3 | 🟢 Small | 0.25 h owner | [F-008-T04](#f-008-t04) | — | — | — | ⏳ 🤔 |

💻 **→** Next: F-009-T01 — Owner decides whether and when to plan multi-user editing (Planned).

| | |
|---|---|
| **Issue** | Editing a trip with others is wanted later, not now. It needs a hosted or shared backend, which Hobo deliberately does not have at first. |
| **Reproduce** | — |
| **Check** | The owner decides whether and when to build it, after share and export (F-008); then this record gets its step plan. |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | Who |
|---|---|---|---|---|---|---|---|---|:---:|
| 🟢 Small | <a id="f-009-t01"></a>F-009-T01 — Owner decides whether and when to plan multi-user editing | 0 h | 0 h | 0 h agent + 0.25 h owner | Planned | [F-008-T04](#f-008-t04) | — | later | ⏳ 🤔 |
| 🟢 Small | **Total** | 0 h | 0 h (0 of 1 steps recorded) | 0.25 h owner | 0 of 1 completed | | | | |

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
| 🟢 Small | <a id="f-013-t03"></a>F-013-T03 — Agent runs OSRM and Photon on the base | 0.5 h | 0 h | 0.5 h | Planned | later | [PR #38](https://github.com/voidbrain/hobo/pull/38) owner check became agent work |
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
| PR / evidence | Steps: F-013-T01: [PR #11](https://github.com/voidbrain/hobo/pull/11) OSRM route and matrix behind the MapProvider adapter, config-only base URL, recorded-fixture contract shared with ORS · F-013-T02: [PR #70](https://github.com/voidbrain/hobo/pull/70) · F-013-T03: [PR #38](https://github.com/voidbrain/hobo/pull/38) owner check became agent work. — |
| Components | — |
| Decisions | — |
| Opened | 2026-11-25 |
| Verification | Pending |
| Reviewed | 2026-11-26 |

</details>

---

### <a id="f-019"></a>[✨ F-019](#top)

**Backup schedule, off-host copy and restore drill for Hobo server data**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔹 P3 | 🟢 Small | 1 h agent + 0.5 h owner | — | — | 🤖 | ⏳ 🧑‍🔧 | — |

💻 **→** Next: F-019-T02 — Scheduled local snapshot and off-host copy configuration (Implemented; verification pending).

| | |
|---|---|
| **Issue** | Hobo stores places, trips, settings and locally saved place images in a Node 24 SQLite database and image directory under `server/data/` (`server/store.ts`, `server/images.ts`). Unlike `𖣂 nerv:F-062`, `🪴 Grover:F-026` and `🚁 FPVBuddy:F-016`, Hobo has no backup command, scheduled snapshot, off-host copy or restore drill; losing the host disk loses saved places, trips and place images. Found during the solution-wide backup inventory (`🚦 coordinator:F-021-T01`). |
| **Reproduce** | Search `server/` and `package.json` for backup, snapshot or `VACUUM INTO`: none exists. |
| **Check** | A consistent SQLite + place-images backup command with retention and an automated restore test (`F-019-T01`); an owner-chosen off-host copy destination and schedule (`F-019-T02`); and one owner restore drill onto a fresh directory proving places, trips and images come back intact (`F-019-T03`). |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | Who | PRs |
|---|---|---|---|---|---|---|---|---|:---:|---|
| 🟢 Small | <a id="f-019-t02"></a>F-019-T02 — Scheduled local snapshot and off-host copy configuration | 1 h | 0 h | 1 h | Implemented; verification pending | — | [F-019-T03](#f-019-t03) | maintenance | 🤖 | [PR #34](https://github.com/voidbrain/hobo/pull/34) plan; [PR #87](https://github.com/voidbrain/hobo/pull/87) recorded |
| 🟢 Small | <a id="f-019-t03"></a>F-019-T03 — Owner: run one restore drill from an off-host Hobo backup | — | 0 h | 0.5 h owner | Planned | [F-019-T02](#f-019-t02) | — | maintenance | ⏳ 🧑‍🔧 | [PR #34](https://github.com/voidbrain/hobo/pull/34) plan |
| 🟢 Small | **Total** | 2.5 h (2 of 3 steps) | 0 h (0 of 3 steps recorded) | 1 h agent + 0.5 h owner | 1 of 3 completed | | | | | |

<details><summary>Done steps (1)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-019-t01"></a>F-019-T01 — Backup command and automated restore test for SQLite store and place images | 1.5 h | 0 h | Completed | [PR #34](https://github.com/voidbrain/hobo/pull/34) plan; [PR #72](https://github.com/voidbrain/hobo/pull/72) |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-019.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-019-T01: [PR #34](https://github.com/voidbrain/hobo/pull/34) plan; [PR #72](https://github.com/voidbrain/hobo/pull/72) · F-019-T02: [PR #34](https://github.com/voidbrain/hobo/pull/34) plan; [PR #87](https://github.com/voidbrain/hobo/pull/87) recorded · F-019-T03: [PR #34](https://github.com/voidbrain/hobo/pull/34) plan. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-02 |
| Verification | Pending |
| Reviewed | 2026-12-02 |

</details>

---

### <a id="f-026"></a>[✨ F-026](#top)

**Reconcile Harness 14.2.0 -> 14.2.1**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔹 P3 | 🟢 Small | 0 h | — | — | — | — | — |

💻 **→** Next: all steps closed; verify and close the record.

| | |
|---|---|
| **Issue** | Harness v14.2.1 (2026-12-14) is a patch: the copied tools/work-items.mjs makes work:pr refuse a record ID of a JSON record unless --all-steps (B-175; a wrong call named 56 steps in one PR), tools/verification.mjs gains a JSDoc block, docs/agents/pull-requests.md names the step form. This repository is on 14.2.0 |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update |
| **Check** | check-harness --strict matches v14.2.1; checks and CI green |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | PRs |
|---|---|---|---|---|---|---|
| — | **Total** | — | 0 h (0 of 1 steps recorded) | 0 h | 1 of 1 completed | |

<details><summary>Done steps (1)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-026-t01"></a>F-026-T01 — Copy the changed files from v14.2.1 and move the stamp | — | 0 h | Completed | [PR #73](https://github.com/voidbrain/hobo/pull/73) recorded |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-026.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-026-T01: [PR #73](https://github.com/voidbrain/hobo/pull/73) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-14 |
| Verification | Pending |
| Reviewed | 2026-12-14 |

</details>

---

### <a id="f-028"></a>[✨ F-028](#top)

**Reconcile Harness 14.2.1 -> 14.2.2**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔹 P3 | 🟢 Small | 0 h | — | — | — | — | — |

💻 **→** Next: all steps closed; verify and close the record.

| | |
|---|---|
| **Issue** | Harness v14.2.2 (2026-12-14) is a patch, released at agent speed: the copied tools/merge-when-green.mjs regenerates the archive recap in a merge train (B-177, which broke Bricks train #384) and, in an Angular project, tools/check-conventions.mjs skips files git ignores (B-176). This repository is on 14.2.1 |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update |
| **Check** | check-harness --strict matches v14.2.2; checks and CI green |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | PRs |
|---|---|---|---|---|---|---|
| — | **Total** | — | 0 h (0 of 1 steps recorded) | 0 h | 1 of 1 completed | |

<details><summary>Done steps (1)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-028-t01"></a>F-028-T01 — Copy the changed files from v14.2.2 and move the stamp | — | 0 h | Completed | [PR #85](https://github.com/voidbrain/hobo/pull/85) recorded |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-028.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-028-T01: [PR #85](https://github.com/voidbrain/hobo/pull/85) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-14 |
| Verification | Pending |
| Reviewed | 2026-12-14 |

</details>

---

### <a id="f-029"></a>[✨ F-029](#top)

**Reconcile Harness 14.2.2 -> 14.4.0**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔹 P3 | 🟢 Small | 0 h | — | — | — | — | — |

💻 **→** Next: all steps closed; verify and close the record.

| | |
|---|---|
| **Issue** | Harness v14.3.0 and v14.4.0 (2026-12-15) are minors released at agent speed: the copied tools/guard.mjs refuses an unbriefed agent, a PR update and a manual merge in the Claude Code adapter (14.3.0); tools/new.mjs skips IDs on unmerged pushed branches and scans branches about 5x faster, tools/ci-status.mjs and tools/check-freshness.mjs read optional mainWorkflows, tools/merge-when-green.mjs reads a conflict again before the PR goes back, and tools/check-conventions.mjs treats declared public API and private apps correctly (14.4.0). This repository is on 14.2.2 |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update |
| **Check** | check-harness --strict matches v14.4.0; checks and CI green |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | PRs |
|---|---|---|---|---|---|---|
| — | **Total** | — | 0 h (0 of 1 steps recorded) | 0 h | 1 of 1 completed | |

<details><summary>Done steps (1)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-029-t01"></a>F-029-T01 — Copy the changed files from v14.4.0 and move the stamp | — | 0 h | Completed | [PR #94](https://github.com/voidbrain/hobo/pull/94) recorded |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-029.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-029-T01: [PR #94](https://github.com/voidbrain/hobo/pull/94) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-15 |
| Verification | Pending |
| Reviewed | 2026-12-15 |

</details>

---

### <a id="f-030"></a>[✨ F-030](#top)

**Reconcile Harness 14.4.0 -> 14.5.0**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔹 P3 | 🟢 Small | 0 h | — | — | — | — | — |

💻 **→** Next: all steps closed; verify and close the record.

| | |
|---|---|
| **Issue** | Harness v14.5.0 (2026-12-15) is a minor released at agent speed: agent lanes free their installs (parallel-work.md "Free the lane's disk", the brief rule in tools/new.mjs), a new tools/worktree-sweep.mjs (npm run worktree:sweep; --check-disk is the free-disk guard), tools/install-deps.mjs refuses below disk.minFreeGB of free disk, and tools/check-freshness.mjs lists other worktrees holding installs (F-147). This repository is on 14.4.0 |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update |
| **Check** | check-harness --strict matches v14.5.0; checks and CI green |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | PRs |
|---|---|---|---|---|---|---|
| — | **Total** | — | 0 h (0 of 1 steps recorded) | 0 h | 1 of 1 completed | |

<details><summary>Done steps (1)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-030-t01"></a>F-030-T01 — Copy the changed files from v14.5.0 and move the stamp | — | 0 h | Completed | [PR #96](https://github.com/voidbrain/hobo/pull/96) recorded |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-030.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-030-T01: [PR #96](https://github.com/voidbrain/hobo/pull/96) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-15 |
| Verification | Pending |
| Reviewed | 2026-12-15 |

</details>

---

### <a id="f-031"></a>[✨ F-031](#top)

**Reconcile Harness 14.5.0 -> 14.5.1**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔹 P3 | 🟢 Small | 0 h | — | — | — | — | — |

💻 **→** Next: all steps closed; verify and close the record.

| | |
|---|---|
| **Issue** | Harness v14.5.1 (2026-12-15) is a patch released at agent speed: the lander (tools/merge-when-green.mjs) lands ready PRs within ten rounds even while other listed PRs keep getting new heads, and docs/agents/parallel-work-landing.md says so (B-184). This repository is on 14.5.0 |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update |
| **Check** | check-harness --strict matches v14.5.1; checks and CI green |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | PRs |
|---|---|---|---|---|---|---|
| — | **Total** | — | 0 h (0 of 1 steps recorded) | 0 h | 1 of 1 completed | |

<details><summary>Done steps (1)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-031-t01"></a>F-031-T01 — Copy the changed files from v14.5.1 and move the stamp | — | 0 h | Completed | [PR #97](https://github.com/voidbrain/hobo/pull/97) recorded |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-031.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-031-T01: [PR #97](https://github.com/voidbrain/hobo/pull/97) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-15 |
| Verification | Pending |
| Reviewed | 2026-12-15 |

</details>

---

### <a id="f-032"></a>[✨ F-032](#top)

**Reconcile Harness 14.5.1 -> 14.5.2**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔹 P3 | 🟢 Small | 0.25 h | — | — | 🤖 | — | — |

💻 **→** Next: F-032-T01 — Copy the changed files from v14.5.2 and move the stamp (Implemented; verification pending).

| | |
|---|---|
| **Issue** | Harness v14.5.2 (2026-12-15) is a patch released at agent speed: 15 copied tools (archive-recap, backlog-dependencies, backlog-queue, check-audits, code-map, friction, maintenance, new, overlap, reconcile-preview, task-claims, usage-launch, verification, work-items, work-usage) compared import.meta.url with argv[1] without realpath, so started through a symlinked path they printed nothing and exited 0; they now compare real paths (B-186). This repository is on 14.5.1 |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update |
| **Check** | check-harness --strict matches v14.5.2; checks and CI green |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Areas | PRs |
|---|---|---|---|---|---|---|---|
| 🟢 Small | <a id="f-032-t01"></a>F-032-T01 — Copy the changed files from v14.5.2 and move the stamp | — | 0 h | 0.25 h | Implemented; verification pending | maintenance | [PR #98](https://github.com/voidbrain/hobo/pull/98) recorded |
| 🟢 Small | **Total** | — | 0 h (0 of 1 steps recorded) | 0.25 h | 0 of 1 completed | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-032.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-032-T01: [PR #98](https://github.com/voidbrain/hobo/pull/98) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-15 |
| Verification | Pending |
| Reviewed | 2026-12-15 |

</details>

---

### <a id="f-033"></a>[✨ F-033](#top)

**Reconcile Harness 14.5.2 -> 14.8.0**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔹 P3 | 🟢 Small | 0.5 h | — | — | 🤖 | — | — |

💻 **→** Next: F-033-T01 — Copy the changed files from v14.8.0, reconcile the adapted ones and move the stamp (Implemented; verification pending).

| | |
|---|---|
| **Issue** | Harness v14.8.0 (2026-12-16) is out: copied tools re-read git and gh output over 1 MiB (14.5.3, 14.5.4), record notes and style guide entries are one file each (14.6.0), the lander reruns a failed gate with the jobs that need it (14.6.1, 14.8.0), a newer push cancels a PR's older CI run (14.7.0), and new.mjs record takes the number the Coordinator's live index reserves (14.8.0). This repository is on 14.5.2 |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update and the adapted files to reconcile by hand |
| **Check** | check-harness --strict matches v14.8.0; checks and CI green |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Areas | PRs |
|---|---|---|---|---|---|---|---|
| 🟢 Small | <a id="f-033-t01"></a>F-033-T01 — Copy the changed files from v14.8.0, reconcile the adapted ones and move the stamp | — | 0 h | 0.5 h | Implemented; verification pending | maintenance | [PR #106](https://github.com/voidbrain/hobo/pull/106) recorded |
| 🟢 Small | **Total** | — | 0 h (0 of 1 steps recorded) | 0.5 h | 0 of 1 completed | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-033.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-033-T01: [PR #106](https://github.com/voidbrain/hobo/pull/106) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-16 |
| Verification | Pending |
| Reviewed | 2026-12-16 |

</details>

---

### <a id="b-006"></a>[🐞 B-006](#top)

**Trip editor drops the location of a custom start or end point**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔹 P3 | 🟡 Medium | 1.5 h | — | — | 🤖 | — | — |

💻 **→** Next: B-006-T01 — Keep a custom endpoint's stored location in the trip editor (Implemented; verification pending).

| | |
|---|---|
| **Issue** | A trip whose start or end point has a location but matches neither the current home nor a saved place (seen with a trip written through /api/trips; a home changed after the trip was made likely too) opens in the editor as a custom name with no location: the editor's totals leave out that leg while MCP trip_totals counts it, and saving the trip would erase the location. |
| **Reproduce** | Seen 2026-12-15 (queue OA, checking F-011-T02, invented data): a trip written through `POST /api/trips` with `from`/`to` `{ "name": "Harbour Base", "location": {…} }` and no `placeId`: the editor's Summary gave 59 km, 1 h 7 min (no leg to or from Harbour Base) while `trip_totals` gave 100.758 km, 127 min. `TripsPage.endpoint` returns `location: null` for the custom choice, so Save would also write the location away (read from the code, not run). Not tried: a home changed after the trip was made, which should reach the same custom choice. |
| **Check** | A failing test first: a stored custom endpoint with a location keeps it in the editor's legs and totals and after Save, so the app and trip_totals give the same numbers. |

**Steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Areas | PRs |
|---|---|---|---|---|---|---|---|
| 🟡 Medium | <a id="b-006-t01"></a>B-006-T01 — Keep a custom endpoint's stored location in the trip editor | — | 0 h | 1.5 h | Implemented; verification pending | trips | [PR #102](https://github.com/voidbrain/hobo/pull/102) record; [PR #104](https://github.com/voidbrain/hobo/pull/104) failing e2e test, then the fix |
| 🟡 Medium | **Total** | — | 0 h (0 of 1 steps recorded) | 1.5 h | 0 of 1 completed | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/B-006.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: B-006-T01: [PR #102](https://github.com/voidbrain/hobo/pull/102) record; [PR #104](https://github.com/voidbrain/hobo/pull/104) failing e2e test, then the fix. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-15 |
| Verification | Pending |
| Reviewed | 2026-12-15 |

</details>

---

### <a id="f-005"></a>[✨ F-005](#top)

**What-if: compare another order or set of stops**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔹 P3 | 🟡 Medium | 4 h | — | — | 🤖 | — | — |

💻 **→** Next: F-005-T01 — Pure what-if evaluation (Implemented; verification pending).

| | |
|---|---|
| **Issue** | Before changing a plan, the owner wants to try another order or a different set of stops (for example A, C, D instead of A, B, C, D) and see km and time, without changing the saved plan, then choose. |
| **Reproduce** | Reordering stops changes the saved trip immediately. |
| **Check** | A scratch copy can be reordered or have stops toggled; km and time are compared with the saved plan using cached legs (only missing pairs are queried, in one matrix call); the owner applies or discards it; the saved plan is untouched until applied. |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | PRs |
|---|---|---|---|---|---|---|---|---|---|
| 🟡 Medium | <a id="f-005-t01"></a>F-005-T01 — Pure what-if evaluation | 1.5 h | 0 h | 1.5 h | Implemented; verification pending | — | [F-005-T02](#f-005-t02) | trips | [PR #86](https://github.com/voidbrain/hobo/pull/86) recorded |
| 🟡 Medium | <a id="f-005-t02"></a>F-005-T02 — What-if panel | 2.5 h | 0 h | 2.5 h | Implemented; verification pending | [F-005-T01](#f-005-t01) | — | trips | [PR #87](https://github.com/voidbrain/hobo/pull/87) recorded |
| 🟡 Medium | **Total** | 4 h | 0 h (0 of 2 steps recorded) | 4 h | 0 of 2 completed | | | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-005.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-005-T01: [PR #86](https://github.com/voidbrain/hobo/pull/86) recorded · F-005-T02: [PR #87](https://github.com/voidbrain/hobo/pull/87) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-11-25 |
| Verification | Pending |
| Reviewed | 2026-11-25 |

</details>

---

### <a id="f-006"></a>[✨ F-006](#top)

**Variants: tabs per trip for A/B testing**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔹 P3 | 🟡 Medium | 2 h | — | — | 🤖 | — | — |

💻 **→** Next: F-006-T02 — Variant tabs and comparison (Implemented; verification pending).

| | |
|---|---|
| **Issue** | A trip can hold several variants, shown as tabs, to compare alternative plans. |
| **Reproduce** | A trip has one plan only. |
| **Check** | A variant can be created by duplicating the current one, renamed and deleted; tabs switch between them; totals of the variants can be compared side by side. |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Areas | PRs |
|---|---|---|---|---|---|---|---|
| 🟡 Medium | <a id="f-006-t02"></a>F-006-T02 — Variant tabs and comparison | 2 h | 0 h | 2 h | Implemented; verification pending | trips | [PR #71](https://github.com/voidbrain/hobo/pull/71) API job made no code; waits on F-004-T03; [PR #86](https://github.com/voidbrain/hobo/pull/86) recorded |
| 🟡 Medium | **Total** | 3.5 h | 0 h (0 of 2 steps recorded) | 2 h | 1 of 2 completed | | |

<details><summary>Done steps (1)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-006-t01"></a>F-006-T01 — Variant model | 1.5 h | 0 h | Completed | [PR #66](https://github.com/voidbrain/hobo/pull/66) implemented; awaiting CI |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-006.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-006-T01: [PR #66](https://github.com/voidbrain/hobo/pull/66) implemented; awaiting CI · F-006-T02: [PR #71](https://github.com/voidbrain/hobo/pull/71) API job made no code; waits on F-004-T03; [PR #86](https://github.com/voidbrain/hobo/pull/86) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-11-25 |
| Verification | Pending |
| Reviewed | 2026-11-25 |

</details>

---

### <a id="f-020"></a>[✨ F-020](#top)

**Reconcile to the current 🦺 Harness release, with built backlog views**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔹 P3 | 🟡 Medium | 3 h | `project-harness:F-140-T01` | — | 🤖 | — | — |

💻 **→** Next: F-020-T01 — Reconcile to the current Harness release, with built backlog views (Implemented; verification pending).

| | |
|---|---|
| **Issue** | 🦺 Harness F-140 (NERV owner 2026-12-10, "yes"): every project stops committing docs/BACKLOG.md and builds it on the backlog-views branch, so parallel PRs no longer conflict on it; this project is on Harness 10.27.0, and built views arrive with its reconcile. |
| **Reproduce** | `npm run check:freshness` reports the harness release behind. |
| **Check** | `F-020-T01`: reconciled to the release that ships project-harness:F-140-T01 (APPLY.md, Reconciling); docs/BACKLOG.md no longer tracked, ignored, and published on backlog-views; check:fast and the tests pass. |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | PRs |
|---|---|---|---|---|---|---|---|---|
| 🟡 Medium | <a id="f-020-t01"></a>F-020-T01 — Reconcile to the current Harness release, with built backlog views | 3 h | 0 h | 3 h | Implemented; verification pending | `project-harness:F-140-T01` | — | [PR #42](https://github.com/voidbrain/hobo/pull/42) recorded; [PR #43](https://github.com/voidbrain/hobo/pull/43) recorded; [PR #46](https://github.com/voidbrain/hobo/pull/46) recorded; [PR #47](https://github.com/voidbrain/hobo/pull/47) reconciled to 13.1.1: records as JSON, built views, required checks; UI baseline waits on project-harness:F-139-T04; audit.enforce stays off (audit overdue); [PR #51](https://github.com/voidbrain/hobo/pull/51) Harness 13.2.0; [PR #52](https://github.com/voidbrain/hobo/pull/52) Harness 14.0.0; [PR #54](https://github.com/voidbrain/hobo/pull/54) reconciliation sweep: implemented in part; [PR #58](https://github.com/voidbrain/hobo/pull/58) UI baseline moved to F-024-T02 |
| 🟡 Medium | **Total** | 3 h | 0 h (0 of 1 steps recorded) | 3 h | 0 of 1 completed | | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-020.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-020-T01: [PR #42](https://github.com/voidbrain/hobo/pull/42) recorded; [PR #43](https://github.com/voidbrain/hobo/pull/43) recorded; [PR #46](https://github.com/voidbrain/hobo/pull/46) recorded; [PR #47](https://github.com/voidbrain/hobo/pull/47) reconciled to 13.1.1: records as JSON, built views, required checks; UI baseline waits on project-harness:F-139-T04; audit.enforce stays off (audit overdue); [PR #51](https://github.com/voidbrain/hobo/pull/51) Harness 13.2.0; [PR #52](https://github.com/voidbrain/hobo/pull/52) Harness 14.0.0; [PR #54](https://github.com/voidbrain/hobo/pull/54) reconciliation sweep: implemented in part; [PR #58](https://github.com/voidbrain/hobo/pull/58) UI baseline moved to F-024-T02. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-10 |
| Verification | Pending |
| Reviewed | 2026-12-10 |

</details>

---

### <a id="f-018"></a>[✨ F-018](#top)

**NERV write tools: add a place to a trip and set a place's image, behind NERV's approval**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔹 P3 | 🔴 Large | 5 h | [F-011-T01](#f-011-t01), [F-011-T03](#f-011-t03) | — | 🤖 | — | — |

💻 **→** Next: F-018-T01 — Write-tool contract in docs/DESIGN.md (Implemented; verification pending).

| | |
|---|---|
| **Issue** | Owner decision 2026-11-26 in chat: "yes to both", including adding places to Hobo trips by chat ("aggiungi Rocca Calascio al trip di agosto") via MCP behind NERV's approval. The same day the owner asked to attach an image to a place from NERV chat ("put it in chat and tell to use that, or to find some on the web, propose … and save the accepted", nerv:F-143). Hobo's MCP tools are read-only (F-011). The owner uses all modules in Italian. |
| **Reproduce** | After F-011-T01, `tools/list` on Hobo's MCP endpoint shows only list_places, get_trip and trip_totals; NERV cannot add a place or set an image. |
| **Check** | A written contract (F-018-T01); hobo_find_place and hobo_add_place_to_trip (name → geocode → owner confirms in NERV → add, F-018-T02) and hobo_set_place_image (bytes or https URL, attribution stored, F-018-T03), all validated, idempotent by requestId and annotated as writes so NERV asks first; the credit line in the gallery (F-018-T04); hobo-v1's decline case becomes a write case, Italian and English (F-018-T05). |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | PRs |
|---|---|---|---|---|---|---|---|---|---|
| 🟢 Small | <a id="f-018-t01"></a>F-018-T01 — Write-tool contract in docs/DESIGN.md | 0.5 h | 0 h | 0.5 h | Implemented; verification pending | [F-011-T01](#f-011-t01) | [F-018-T02](#f-018-t02), [F-018-T03](#f-018-t03) | trips | [PR #19](https://github.com/voidbrain/hobo/pull/19) plan; [PR #87](https://github.com/voidbrain/hobo/pull/87) recorded |
| 🟡 Medium | <a id="f-018-t02"></a>F-018-T02 — Find a place by name and add it to a trip | 1.5 h | 0 h | 1.5 h | Implemented; verification pending | [F-018-T01](#f-018-t01) | [F-018-T05](#f-018-t05) | trips | [PR #19](https://github.com/voidbrain/hobo/pull/19) plan; [PR #101](https://github.com/voidbrain/hobo/pull/101) implementation |
| 🟡 Medium | <a id="f-018-t03"></a>F-018-T03 — Set a place's image with attribution | 1.5 h | 0 h | 1.5 h | Implemented; verification pending | [F-018-T01](#f-018-t01) | [F-018-T04](#f-018-t04), [F-018-T05](#f-018-t05) | trips | [PR #19](https://github.com/voidbrain/hobo/pull/19) plan; [PR #88](https://github.com/voidbrain/hobo/pull/88) implemented |
| 🟢 Small | <a id="f-018-t04"></a>F-018-T04 — Show the image credit in the place gallery | 0.75 h | 0 h | 0.75 h | Implemented; verification pending | [F-018-T03](#f-018-t03) | — | trips | [PR #19](https://github.com/voidbrain/hobo/pull/19) plan; [PR #53](https://github.com/voidbrain/hobo/pull/53) dependency on B-003-T01 from the full audit; [PR #89](https://github.com/voidbrain/hobo/pull/89) queue BH: implemented |
| 🟢 Small | <a id="f-018-t05"></a>F-018-T05 — hobo-v1 write cases, Italian and English | 0.75 h | 0 h | 0.75 h | Implemented; verification pending | [F-018-T02](#f-018-t02), [F-018-T03](#f-018-t03), [F-011-T03](#f-011-t03) | — | trips | [PR #19](https://github.com/voidbrain/hobo/pull/19) plan; [PR #105](https://github.com/voidbrain/hobo/pull/105) implementation |
| 🔴 Large | **Total** | 5 h | 0 h (0 of 5 steps recorded) | 5 h | 0 of 5 completed | | | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-018.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-018-T01: [PR #19](https://github.com/voidbrain/hobo/pull/19) plan; [PR #87](https://github.com/voidbrain/hobo/pull/87) recorded · F-018-T02: [PR #19](https://github.com/voidbrain/hobo/pull/19) plan; [PR #101](https://github.com/voidbrain/hobo/pull/101) implementation · F-018-T03: [PR #19](https://github.com/voidbrain/hobo/pull/19) plan; [PR #88](https://github.com/voidbrain/hobo/pull/88) implemented · F-018-T04: [PR #19](https://github.com/voidbrain/hobo/pull/19) plan; [PR #53](https://github.com/voidbrain/hobo/pull/53) dependency on B-003-T01 from the full audit; [PR #89](https://github.com/voidbrain/hobo/pull/89) queue BH: implemented · F-018-T05: [PR #19](https://github.com/voidbrain/hobo/pull/19) plan; [PR #105](https://github.com/voidbrain/hobo/pull/105) implementation. — |
| Components | — |
| Decisions | — |
| Opened | 2026-11-26 |
| Verification | Pending |
| Reviewed | 2026-11-26 |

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
