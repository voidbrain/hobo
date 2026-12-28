# <a id="top"></a>Hobo backlog

Current work ledger, reviewed 22 December 2026 against main `801e637`. PRs #134–#146 green. Generated from [record sources](work/records) and [steps](work/tasks) by `npm run work:build`: edit those, not this file. [Rules](BACKLOG-RULES.md) · [Archive](archive/README.md) · [Reading the records](#how-to-use-this-file).

<!-- totals:start -->
**Remaining effort:** 13.75 h agent + 2.75 h owner across 30 open steps of 15 features and 6 other records. Generated from the task files.
<!-- totals:end -->

## Work items

Bugs (B-) and features (F-) in one list, in work-queue order. Steps: `effort` = remaining agent time (🟢 up to 1 h · 🟡 4 h · 🔴 8 h · 🟣 more); `h` = agent hours, owner time apart; a step status is not the record's acceptance.

### <a id="f-037"></a>[✨ F-037](#top)

**Hobo runs as a background service on the Mac, connected to NERV**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔺 P1 | 🟢 Small | 0.5 h owner | — | [F-019-T03](#f-019-t03) | — | 🧑‍🔧 | — |

🧑 **→** Next: [🧑‍🔧](acceptance/f-037-t02-hobo-service.md) F-037-T02 — Owner: install the Hobo service and connect it to NERV (Planned).

| | |
|---|---|
| **Issue** | NERV can use Hobo's tools (POST /mcp, F-011, F-018) only while someone runs npm run server: nothing starts the server with the Mac, and the owner's data sits in the development checkout (server/data, ignored by git). F-011-T02 was a trial. Owner 2026-12-22 in chat: "Hobo to NERV yes, intent from beginning". |
| **Reproduce** | Restart the Mac and ask NERV for a trip's totals: no server answers. |
| **Check** | One command installs a launchd service on a fixed loopback port that starts with the Mac, runs from its own copy (not a checkout) and keeps its data in a fixed folder; the existing places, trips and images are copied, counted and never changed; the page the owner opens shows the same data; NERV answers a trip question from chat through it. |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | Who | PRs |
|---|---|---|---|---|---|---|---|---|:---:|---|
| 🟢 Small | <a id="f-037-t02"></a>F-037-T02 — Owner: install the Hobo service and connect it to NERV | — | 0 h | 0.5 h owner | Planned | — | [F-019-T03](#f-019-t03) | trips | [🧑‍🔧](acceptance/f-037-t02-hobo-service.md) | [PR #123](https://github.com/voidbrain/hobo/pull/123) owner page |
| 🟢 Small | **Total** | 3 h (1 of 2 steps) | 0 h (0 of 2 steps recorded) | 0.5 h owner | 1 of 2 completed | | | | | |

<details><summary>Done steps (1)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-037-t01"></a>F-037-T01 — Install, status and uninstall of the Hobo service, with the page and the owner's data | 3 h | 0 h | Completed | [PR #123](https://github.com/voidbrain/hobo/pull/123) service, data copy and page |

</details>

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

### <a id="b-024"></a>[🐞 B-024](#top)

**Agent rules describe the project as it is on main**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔶 P2 | 🟢 Small | 0 h | — | — | — | — | — |

💻 **→** Next: all steps closed; verify and close the record.

| | |
|---|---|
| **Issue** | AGENTS.md leaves out the required e2e job and its command, and calls the map providers planned although they are built. |
| **Reproduce** | Read the lines named in the Issue at the commit before this fix, against the files, scripts, records and GitHub settings they describe (prompt audit, 2026-12-23). |
| **Check** | The required jobs match GitHub's branch protection, the command list has npm run e2e, and the map lines describe src/app/maps/ and server/. |

**Steps**

| Effort | Step | Estimate | Actual | Remaining | Status | PRs |
|---|---|---|---|---|---|---|
| — | **Total** | — | 0 h (0 of 1 steps recorded) | 0 h | 1 of 1 completed | |

<details><summary>Done steps (1)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="b-024-t01"></a>B-024-T01 — Agent rules describe the project as it is on main | — | 0 h | Completed | [PR #154](https://github.com/voidbrain/hobo/pull/154) recorded |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/B-024.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: B-024-T01: [PR #154](https://github.com/voidbrain/hobo/pull/154) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-23 |
| Verification | Pending |
| Reviewed | 2026-12-23 |

</details>

---

### <a id="b-025"></a>[🐞 B-025](#top)

**The leg-cache test does not depend on today's date**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔶 P2 | 🟢 Small | 0.25 h | — | — | 🤖 | — | — |

💻 **→** Next: B-025-T01 — Give the leg-cache test a fixed clock (Implemented; verification pending).

| | |
|---|---|
| **Issue** | A route test stores a leg dated 2026-11-26 and reads it back with the real clock. Legs expire after 30 days, so the test fails since 2026-12-26 and CI on main is red, with no fault in the app. |
| **Reproduce** | Run npx ng test --watch=false on 8b86fa4 on 2026-12-26 or later: 1 of 258 fails, 'fetches an uncached route once and serves subsequent lookups from the leg cache'. With the process clock 20 days back all 258 pass. |
| **Check** | The test passes on any date; both suites pass with the clock moved by 45, 400, 3650 and -400 days. |

**Steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Areas | PRs |
|---|---|---|---|---|---|---|---|
| 🟢 Small | <a id="b-025-t01"></a>B-025-T01 — Give the leg-cache test a fixed clock | — | 0 h | 0.25 h | Implemented; verification pending | maintenance | [PR #161](https://github.com/voidbrain/hobo/pull/161) fixed clock for the leg-cache test |
| 🟢 Small | **Total** | — | 0 h (0 of 1 steps recorded) | 0.25 h | 0 of 1 completed | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/B-025.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: B-025-T01: [PR #161](https://github.com/voidbrain/hobo/pull/161) fixed clock for the leg-cache test. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-28 |
| Verification | Pending |
| Reviewed | 2026-12-28 |

</details>

---

### <a id="b-026"></a>[🐞 B-026](#top)

**A trip name that two trips share is asked back**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔶 P2 | 🟢 Small | 0.75 h | — | — | 🤖 | — | — |

💻 **→** Next: B-026-T01 — Refuse a trip name that several trips share, and tell them apart by dates and id (Implemented; verification pending).

| | |
|---|---|
| **Issue** | The MCP tools take a trip by id or name. When two trips have the same full name, the older one is taken without a word, also by hobo_add_place_to_trip, which then writes into it. A part of a name that matches several trips is refused, as DESIGN.md says; an equal full name is not. |
| **Reproduce** | Save two trips named Agosto, 2025 and 2026. get_trip with trip Agosto answers the 2025 one; hobo_add_place_to_trip with tripId Agosto adds the stop to 2025-08-01 and reports success. |
| **Check** | A full name shared by two or more trips is refused by every tool that takes a trip, nothing is written, and the refusal tells the trips apart by dates and id; an id, or a full name only one trip has, works as now. |

**Steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Areas | PRs |
|---|---|---|---|---|---|---|---|
| 🟢 Small | <a id="b-026-t01"></a>B-026-T01 — Refuse a trip name that several trips share, and tell them apart by dates and id | — | 0 h | 0.75 h | Implemented; verification pending | trips | [PR #162](https://github.com/voidbrain/hobo/pull/162) opened by NERV from coding/b-026-t01-6b8f4a98 |
| 🟢 Small | **Total** | — | 0 h (0 of 1 steps recorded) | 0.75 h | 0 of 1 completed | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/B-026.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: B-026-T01: [PR #162](https://github.com/voidbrain/hobo/pull/162) opened by NERV from coding/b-026-t01-6b8f4a98. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-28 |
| Verification | Pending |
| Reviewed | 2026-12-28 |

</details>

---

### <a id="b-031"></a>[🐞 B-031](#top)

**Hobo does not start while another program reads its database**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔶 P2 | 🟢 Small | 0.25 h | — | — | 🤖 | — | — |

💻 **→** Next: B-031-T01 — Wait for a database that is in use for a moment, and start the test's new server once the old one has ended (Implemented; verification pending).

| | |
|---|---|
| **Issue** | The service test "runs without the share page when another program took its port" (F-008-T14) failed once on a CI runner with "Hobo runs" after 5380 ms (2026-12-28). The new server had ended, not started slowly. Two causes, both reproduced: 1. In the server: `openPlaceStore` opens the database without waiting. While another connection reads or recovers it, as `npm run service -- status` and a backup do for a moment, the start ends with "database is locked" (`PRAGMA journal_mode = WAL`). launchd starts Hobo again, after its pause of some seconds. 2. In the test: it starts the new server as soon as the old one's share port is free. A server frees its ports before its data (B-018), so the new one can find the data in use and stops with "another Hobo server uses …", which is right. The launchd of the test does not start a program again, so the test waited its 5 seconds for a program that had ended. Which of the two it was on the runner is not known: the log does not keep the server's output. |
| **Reproduce** | 1. Keep a database exclusively for 0.3 s from another thread and call `openPlaceStore`: it throws at once. In the service test, with cause 2 repaired, 2 of about 36 runs failed this way (the test asks for the status in a loop). 2. Let the old server keep its data 0.3 s after its ports (`closesSlowly(300)`): the test fails every time. |
| **Check** | A server that finds its database in use for a moment waits and starts; the test starts the new server only once the old program has ended; the limit of the test is not longer. |

**Steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Areas | PRs |
|---|---|---|---|---|---|---|---|
| 🟢 Small | <a id="b-031-t01"></a>B-031-T01 — Wait for a database that is in use for a moment, and start the test's new server once the old one has ended | — | 0 h | 0.25 h | Implemented; verification pending | maintenance | [PR #166](https://github.com/voidbrain/hobo/pull/166) implemented |
| 🟢 Small | **Total** | — | 0 h (0 of 1 steps recorded) | 0.25 h | 0 of 1 completed | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/B-031.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: B-031-T01: [PR #166](https://github.com/voidbrain/hobo/pull/166) implemented. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-28 |
| Verification | Pending |
| Reviewed | 2026-12-28 |

</details>

---

### <a id="f-021"></a>[✨ F-021](#top)

**Rotation date for the OpenRouteService key**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔹 P3 | 🟢 Small | 0.25 h agent + 0.5 h owner | — | [F-002-T07](#f-002-t07), [F-007-T04](#f-007-t04) | ⏳ | 🧑‍🔧 | — |

🧑 **→** Next: [🧑‍🔧](work/records/F-021.md) F-021-T01 — Owner reads the key's creation date and rotates the OpenRouteService key (Planned).

| | |
|---|---|
| **Issue** | The local server reads the OpenRouteService API key (routing and place search) from openRouteServiceApiKey in the git-ignored server/config.local.json, or HOBO_ORS_API_KEY; no file records when it was created or last rotated, and nothing reminds anyone to rotate it (coordinator CREDENTIALS: last rotation unknown; 2026-12-13 gap review proposal 16, repeats H4, accepted by the owner in chat, "accept all") |
| **Reproduce** | git grep -n -i rotat -- docs README.md server finds no rotation date; the setting was added 2026-11-26 (F-007-T01, e38ef17) |
| **Check** | The OpenRouteService key's last rotation date is recorded in this record, and the next rotation is an owner step with notBefore 90 days after it, so check:freshness names it when it is due |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | Who | PRs |
|---|---|---|---|---|---|---|---|---|:---:|---|
| 🟢 Small | <a id="f-021-t01"></a>F-021-T01 — Owner reads the key's creation date and rotates the OpenRouteService key | — | 0 h | 0 h agent + 0.25 h owner | Planned | — | [F-002-T07](#f-002-t07), [F-007-T04](#f-007-t04), [F-021-T02](#f-021-t02) | maintenance | [🧑‍🔧](work/records/F-021.md) | [PR #50](https://github.com/voidbrain/hobo/pull/50) 2026-12-13 gap review proposals 16 |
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

### <a id="f-002"></a>[✨ F-002](#top)

**Places: collect and organise**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔶 P2 | 🟢 Small | 0.5 h | [F-021-T01](#f-021-t01) | — | ⏳ | — | — |

💻 **→** Next: F-002-T07 — Agent confirms place-location search and selection (Planned).

| | |
|---|---|
| **Issue** | Places are added at random as they are found, then organised. Each place has a name, description, images, category, tags, notes, a location and the time spent on site (2 h, half day or full day, queues and movement on site included). Deletion must not lose trip references. Data stays on the owner's own machine or base: a small Node 24 `server/` with SQLite (`node:sqlite`) that the Angular app talks to; it also serves the NERV MCP server (F-011), share links (F-008) and keeps API keys off the client. IndexedDB is at most an optional offline cache later. No hosted multi-user backend. |
| **Reproduce** | Before F-002-T06, deleting a place through the API also removed its matching trip stops, and the places page had no delete control. |
| **Check** | A place can be added with only a name, then edited to fill every field; an empty name shows an announced danger error and marks the field invalid; a missing OpenRouteService key is explained; the map-centre control requires zoom level 10; images are stored locally with GPS metadata stripped; places can be filtered and grouped by category and tag; deletion requires keyboard-operable confirmation and announces its result; a referenced place is refused with all trip names and its references stay intact; data survives a restart and never enters git. |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | PRs |
|---|---|---|---|---|---|---|---|---|---|
| 🟢 Small | <a id="f-002-t07"></a>F-002-T07 — Agent confirms place-location search and selection | 0.5 h | 0 h | 0.5 h | Planned | [F-021-T01](#f-021-t01) | — | trips | [PR #47](https://github.com/voidbrain/hobo/pull/47) added at the 13.1.1 reconcile from the record's Procedure cue; [PR #153](https://github.com/voidbrain/hobo/pull/153) recorded |
| 🟢 Small | **Total** | 13 h | 0 h (0 of 7 steps recorded) | 0.5 h | 6 of 7 completed | | | | |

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
| PR / evidence | Steps: F-002-T01: [PR #5](https://github.com/voidbrain/hobo/pull/5) local store service and place model; step review: 2026-11-25 design-reviewer (fresh context, Opus): no blockers; fixed a 500 on a malformed id escape (test first) and added a rollback to a failed migration. Project-only harness edits: package.json (type module, server scripts; npm test also runs the server tests) and a marked CI step. · F-002-T02: [PR #23](https://github.com/voidbrain/hobo/pull/23) place list and form; [PR #26](https://github.com/voidbrain/hobo/pull/26) required-name error accessibility · F-002-T03: [PR #7](https://github.com/voidbrain/hobo/pull/7) content-sniffed place image upload, size limit, EXIF/GPS stripping and thumbnail component; step review: 2026-11-26 Claude (Opus, fresh worktree) reviewed PR #7 written by Gemini. Fixed (test first): an upload announcing a Content-Length over 5 MB is now refused with 413 before its body is read. Added tests: a real decodable JPEG with a well-formed GPS EXIF IFD (stripped, scan data kept; also checked with macOS ImageIO: GPS present before, absent after, image still decodes), deleting a place unlinks its files, and image names that would leave the folder answer 404. · F-002-T05: [PR #28](https://github.com/voidbrain/hobo/pull/28) implemented · F-002-T06: [PR #29](https://github.com/voidbrain/hobo/pull/29) implemented · F-002-T07: [PR #47](https://github.com/voidbrain/hobo/pull/47) added at the 13.1.1 reconcile from the record's Procedure cue; [PR #153](https://github.com/voidbrain/hobo/pull/153) recorded. — |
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
| 🔴 Open | 🔶 P2 | 🟢 Small | 0.25 h | [F-021-T01](#f-021-t01) | — | ⏳ | — | — |

💻 **→** Next: F-007-T04 — Agent checks a live route with the OpenRouteService key (Planned).

| | |
|---|---|
| **Issue** | Maps, routing, the distance/time matrix and geocoding go through one adapter, so providers can change. Start with Leaflet (OpenStreetMap tiles) and OpenRouteService (routing, matrix, geocoding and autocomplete, free key). Leg results are cached so what-if comparisons do not re-query. Routing and geocoding calls go through `server/`, which holds the key in git-ignored `server/config.local.json`; the key never reaches `public/` or the browser. |
| **Reproduce** | Copy `server/config.example.json` to `server/config.local.json`, set `openRouteServiceApiKey`, run `npm run server`, and call `POST http://127.0.0.1:4310/api/maps/route` with two invented `{ lat, lng }` points. |
| **Check** | One `MapProvider` interface; an OpenRouteService implementation tested against recorded fixtures; a Leaflet map component with attribution; a leg cache keyed by provider, profile, from and to; the key read only by `server/` from git-ignored `server/config.local.json`; a live route works with the owner's key. |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | PRs |
|---|---|---|---|---|---|---|---|---|---|
| 🟢 Small | <a id="f-007-t04"></a>F-007-T04 — Agent checks a live route with the OpenRouteService key | 0.25 h | 0 h | 0.25 h | Planned | [F-021-T01](#f-021-t01) | — | trips | [PR #153](https://github.com/voidbrain/hobo/pull/153) recorded |
| 🟢 Small | **Total** | 7.75 h | 0 h (0 of 5 steps recorded) | 0.25 h | 4 of 5 completed | | | | |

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
| PR / evidence | Steps: F-007-T01: [PR #8](https://github.com/voidbrain/hobo/pull/8) MapProvider adapter interface, local config without committed keys, and SQLite leg cache · F-007-T02: [PR #12](https://github.com/voidbrain/hobo/pull/12) MapView: Leaflet, OSM tiles and attribution, markers and route lines from inputs, token classes · F-007-T03: [PR #9](https://github.com/voidbrain/hobo/pull/9) OpenRouteService directions, matrix, geocode and autocomplete via server /api/maps, MapsApi client and recorded fixtures · F-007-T04: [PR #153](https://github.com/voidbrain/hobo/pull/153) recorded · F-007-T05: [PR #17](https://github.com/voidbrain/hobo/pull/17) plan; [PR #64](https://github.com/voidbrain/hobo/pull/64) implemented; awaiting CI. — |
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
| 🔴 Open | 🔹 P3 | 🟡 Medium | 2.25 h | `bricks:F-007-T03` | [F-027-T03](#f-027-t03) | 🤖 | — | — |

💻 **→** Next: F-010-T03 — Install @voidbrain/bricks 0.41.0 (Implemented; verification pending).

| | |
|---|---|
| **Issue** | Shared components should come from 🧱 bricks (coordinator coordinator:F-012), the planned shared UI library voidbrain/bricks. Until it exists, Hobo builds its shared components so they can move there unchanged. |
| **Reproduce** | — |
| **Check** | Shared components live in `src/app/shared/`, take inputs and outputs only, use tokens only and inject no app service, and a lint rule enforces it; once bricks exists, they move there and Hobo imports them. |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | PRs |
|---|---|---|---|---|---|---|---|---|---|
| 🟢 Small | <a id="f-010-t03"></a>F-010-T03 — Install @voidbrain/bricks 0.41.0 | 0.5 h | 0 h | 0.25 h | Implemented; verification pending | — | — | bricks-adoption | [PR #160](https://github.com/voidbrain/hobo/pull/160) implemented |
| 🟡 Medium | <a id="f-010-t02"></a>F-010-T02 — Move shared components to bricks | 2 h | 0 h | 2 h | Planned | `bricks:F-007-T03` | [F-027-T03](#f-027-t03) | bricks-adoption | — |
| 🟡 Medium | **Total** | 4 h | 0 h (0 of 3 steps recorded) | 2.25 h | 1 of 3 completed | | | | |

<details><summary>Done steps (1)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-010-t01"></a>F-010-T01 — Bricks-ready contract and check | 1.5 h | 0 h | Completed | [PR #39](https://github.com/voidbrain/hobo/pull/39) implemented |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-010.md) · [Notes](work/notes/F-010/)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-010-T01: [PR #39](https://github.com/voidbrain/hobo/pull/39) implemented · F-010-T03: [PR #160](https://github.com/voidbrain/hobo/pull/160) implemented. — |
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
| 🔴 Open | 🔶 P2 | 🟢 Small | 0.25 h owner | [F-010-T02](#f-010-t02), `bricks:F-064-T02`, `bricks:F-007-T04` | — | ⏳ | ⏳ 🧑‍🔧 | — |

💻 **→** Next: F-027-T02 — Ask Bricks for what it lacks: an app-header nav and a stop row (Planned).

| | |
|---|---|
| **Issue** | Owner 2026-12-14 (chat, on a screenshot of the trip editor): the editor uses plain browser controls and Hobo's own styling instead of 🧱 Bricks; each stop has a row of four long text buttons ("Move X up / down / to date / Remove X"); the From and To boxes sit oddly in the right column; the Summary totals float in empty space; the map is small. The two plain layout bugs are the header-links gap and the Summary empty space, fixed in #81 as their own small PR. |
| **Reproduce** | Open Trips, edit a trip at 1440 px or on a phone: see the owner's screenshot findings above. |
| **Check** | The trip editor is a form (name, dates, From, To), then a stops list, then a Summary beside a larger map. Fields use Bricks (`bx-form-field`, `bx-input` incl. type date, `bx-select`, `bx-button`); each stop is a `bx-sortable-list` item with compact `bx-icon-button`s (move up, down, to another day, remove: each with an accessible name) and drag to reorder; the totals are `bx-stat` tiles; the map is at least 520 px high on desktop. A real screenshot at 1440 and phone width, light and dark, matches the approved mock side by side ([mock](work/design/trip-editor-v2/mock.html), PNGs beside it). |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | Who | PRs |
|---|---|---|---|---|---|---|---|---|:---:|---|
| 🟢 Small | <a id="f-027-t02"></a>F-027-T02 — Ask Bricks for what it lacks: an app-header nav and a stop row | — | 0 h | 0 h | Planned | `bricks:F-064-T02`, `bricks:F-007-T04` | — | bricks-adoption | ⏳ 🤖 | [PR #82](https://github.com/voidbrain/hobo/pull/82) recorded; [PR #86](https://github.com/voidbrain/hobo/pull/86) recorded; [PR #88](https://github.com/voidbrain/hobo/pull/88) recorded; [PR #100](https://github.com/voidbrain/hobo/pull/100) recorded |
| 🟢 Small | <a id="f-027-t03"></a>F-027-T03 — Rebuild the trip editor form and stops list on Bricks | — | 0 h | 0 h | Planned | [F-010-T02](#f-010-t02) | [F-027-T04](#f-027-t04), [F-027-T05](#f-027-t05) | bricks-adoption | ⏳ 🤖 | [PR #82](https://github.com/voidbrain/hobo/pull/82) recorded |
| 🟢 Small | <a id="f-027-t04"></a>F-027-T04 — Summary on bx-stat tiles beside a larger map | — | 0 h | 0 h | Planned | [F-027-T03](#f-027-t03) | — | bricks-adoption | ⏳ 🤖 | [PR #82](https://github.com/voidbrain/hobo/pull/82) recorded |
| 🟢 Small | <a id="f-027-t05"></a>F-027-T05 — Owner reorders stops with a finger on a real phone | 0 h | 0 h | 0 h agent + 0.25 h owner | Planned | [F-027-T03](#f-027-t03) | — | bricks-adoption | ⏳ 🧑‍🔧 | — |
| 🟢 Small | **Total** | 0 h (1 of 5 steps) | 0 h (0 of 5 steps recorded) | 0.25 h owner | 1 of 5 completed | | | | | |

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
| 🟡 Implemented | 🔶 P2 | 🟢 Small | 0 h | — | — | — | — | — |

💻 **→** Next: all steps closed; verify and close the record.

| | |
|---|---|
| **Issue** | Owner 2026-12-22 in chat: "on nerv or standalone a dashboard to open apps? even run if npm not running?", then "launcher ok". NERV plans one Apps page (nerv:F-265) that starts, stops and opens each app without a terminal. Hobo's service (F-037, pull request 123) starts with the Mac and runs from its own copy; NERV cannot yet ask it which app and version answers. |
| **Reproduce** | Ask the service which app and version it is: no answer names them. |
| **Check** | The installed copy holds the small file that names the app, and the service answers with its id, version and last use; no place, trip or key is in either; the service stays always on. |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | PRs |
|---|---|---|---|---|---|---|
| — | **Total** | 0.5 h | 0 h (0 of 1 steps recorded) | 0 h | 1 of 1 completed | |

<details><summary>Done steps (1)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-038-t01"></a>F-038-T01 — The installed copy's file and the health answer | 0.5 h | 0 h | Completed | [PR #127](https://github.com/voidbrain/hobo/pull/127) recorded; [PR #157](https://github.com/voidbrain/hobo/pull/157) made ready; [PR #158](https://github.com/voidbrain/hobo/pull/158) implemented |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-038.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-038-T01: [PR #127](https://github.com/voidbrain/hobo/pull/127) recorded; [PR #157](https://github.com/voidbrain/hobo/pull/157) made ready; [PR #158](https://github.com/voidbrain/hobo/pull/158) implemented. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-22 |
| Verification | Pending |
| Reviewed | 2026-12-22 |

</details>

---

### <a id="f-042"></a>[✨ F-042](#top)

**Moving a trip to other dates and the stops of its plans**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔶 P2 | 🟢 Small | 1 h agent + 0.25 h owner | — | — | 🤖 | — | 🤔 |

💻 **→** Next: F-042-T01 — Say before saving how many stops the new dates would remove, in every plan (Implemented; verification pending).

| | |
|---|---|
| **Issue** | From the audit of 2026-12-28 (proposal P2). A trip keeps the stops of the dates it still has; stops on other dates are dropped in every plan when the trip is saved (docs/DESIGN.md). A trip of 1 to 2 August moved to September loses every stop of every plan, with no way back, and the editor says nothing: the days are drawn empty, and the other plans are not shown at all. |
| **Reproduce** | Open a saved trip with stops, set both dates to another month and save: every day of every plan is empty, and no message came before. |
| **Check** | Before saving, the editor says how many stops, in which plan, would leave the trip; the owner has decided whether the stops move along with the dates. |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Areas | Who | PRs |
|---|---|---|---|---|---|---|:---:|---|
| 🟢 Small | <a id="f-042-t01"></a>F-042-T01 — Say before saving how many stops the new dates would remove, in every plan | — | 0 h | 1 h | Implemented; verification pending | trips | 🤖 | [PR #167](https://github.com/voidbrain/hobo/pull/167) implemented |
| 🟢 Small | <a id="f-042-t02"></a>F-042-T02 — Owner decides: do the stops move along when a trip gets other dates? | — | 0 h | 0 h agent + 0.25 h owner | Planned | trips | [🤔](work/records/F-042.md) | [PR #167](https://github.com/voidbrain/hobo/pull/167) recorded |
| 🟢 Small | **Total** | — | 0 h (0 of 2 steps recorded) | 1 h agent + 0.25 h owner | 0 of 2 completed | | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-042.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-042-T01: [PR #167](https://github.com/voidbrain/hobo/pull/167) implemented · F-042-T02: [PR #167](https://github.com/voidbrain/hobo/pull/167) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-28 |
| Verification | Pending |
| Reviewed | 2026-12-28 |

</details>

---

### <a id="f-008"></a>[✨ F-008](#top)

**Share and export**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔹 P3 | 🟢 Small | 0.5 h agent + 0.25 h owner | — | [F-009-T01](#f-009-t01) | 🤖 | 🧑‍🔧 | — |

💻 **→** Next: F-008-T10 — Open an exported GPX and KML file in real apps (Planned).

| | |
|---|---|
| **Issue** | A trip can be exported (GPX and KML for navigation apps, PDF for print) and shared as a read-only link. There is no hosted backend, so how a share link is served is the owner's decision. |
| **Reproduce** | A trip cannot leave Hobo. |
| **Check** | GPX and KML files open in a GPX viewer and Google Earth with the stops and the route; a PDF itinerary lists days, stops, legs and totals; a read-only link shows the trip without editing. |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | Who | PRs |
|---|---|---|---|---|---|---|---|---|:---:|---|
| 🟢 Small | <a id="f-008-t05"></a>F-008-T05 — Owner enables Tailscale Funnel for the share path | 0 h | 0 h | 0 h agent + 0.25 h owner | Planned | — | [F-009-T01](#f-009-t01) | trips | [🧑‍🔧](work/records/F-008.md) | [PR #68](https://github.com/voidbrain/hobo/pull/68) recorded; [PR #111](https://github.com/voidbrain/hobo/pull/111) closing sweep 2026-12-16 |
| 🟢 Small | <a id="f-008-t10"></a>F-008-T10 — Open an exported GPX and KML file in real apps | — | 0 h | 0.5 h | Planned | — | — | trips | 🤖 | — |
| 🟢 Small | **Total** | 8.25 h (7 of 14 steps) | 0 h (0 of 14 steps recorded) | 0.5 h agent + 0.25 h owner | 12 of 14 completed | | | | | |

<details><summary>Done steps (12)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-008-t01"></a>F-008-T01 — GPX and KML export | 2 h | 0 h | Completed | [PR #65](https://github.com/voidbrain/hobo/pull/65) implemented; awaiting CI |
| — | <a id="f-008-t02"></a>F-008-T02 — PDF itinerary | 2 h | 0 h | Completed | [PR #86](https://github.com/voidbrain/hobo/pull/86) recorded; [PR #107](https://github.com/voidbrain/hobo/pull/107) closing sweep 2026-12-16 |
| — | <a id="f-008-t03"></a>F-008-T03 — Owner decides how a read-only link is served | 0 h | 0 h | Completed | [PR #68](https://github.com/voidbrain/hobo/pull/68) owner decision recorded |
| — | <a id="f-008-t04"></a>F-008-T04 — Read-only share link | 2.5 h | 0 h | Completed | [PR #76](https://github.com/voidbrain/hobo/pull/76) implementation; [PR #111](https://github.com/voidbrain/hobo/pull/111) closing sweep 2026-12-16 |
| — | <a id="f-008-t06"></a>F-008-T06 — Share page shows a stop's notes | 0.25 h | 0 h | Completed | [PR #78](https://github.com/voidbrain/hobo/pull/78) implemented; [PR #107](https://github.com/voidbrain/hobo/pull/107) closing sweep 2026-12-16 |
| — | <a id="f-008-t07"></a>F-008-T07 — A private-notes field that is never shared | 1.5 h | 0 h | Completed | [PR #78](https://github.com/voidbrain/hobo/pull/78) recorded; [PR #86](https://github.com/voidbrain/hobo/pull/86) recorded; [PR #107](https://github.com/voidbrain/hobo/pull/107) closing sweep 2026-12-16 |
| — | <a id="f-008-t08"></a>F-008-T08 — Export GPX and KML from the trip editor | — | 0 h | Completed | [PR #115](https://github.com/voidbrain/hobo/pull/115) recorded (audit 2026-12-20); [PR #134](https://github.com/voidbrain/hobo/pull/134) recorded |
| — | <a id="f-008-t09"></a>F-008-T09 — Document the share listener and refresh the README status | — | 0 h | Completed | [PR #115](https://github.com/voidbrain/hobo/pull/115) recorded (audit 2026-12-20); [PR #142](https://github.com/voidbrain/hobo/pull/142) recorded |
| — | <a id="f-008-t11"></a>F-008-T11 — Export the trip as it is saved now, and never leave Making the file on screen | — | 0 h | Completed | [PR #137](https://github.com/voidbrain/hobo/pull/137) recorded |
| — | <a id="f-008-t12"></a>F-008-T12 — Say when the exported trip differs from what the editor shows | — | 0 h | Completed | [PR #146](https://github.com/voidbrain/hobo/pull/146) recorded |
| — | <a id="f-008-t13"></a>F-008-T13 — The installed service can serve the share page | — | 0 h | Completed | [PR #144](https://github.com/voidbrain/hobo/pull/144) recorded |
| — | <a id="f-008-t14"></a>F-008-T14 — A taken share port costs the share page, not all of Hobo | — | 0 h | Completed | [PR #145](https://github.com/voidbrain/hobo/pull/145) recorded |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-008.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-008-T01: [PR #65](https://github.com/voidbrain/hobo/pull/65) implemented; awaiting CI · F-008-T02: [PR #86](https://github.com/voidbrain/hobo/pull/86) recorded; [PR #107](https://github.com/voidbrain/hobo/pull/107) closing sweep 2026-12-16 · F-008-T03: [PR #68](https://github.com/voidbrain/hobo/pull/68) owner decision recorded · F-008-T04: [PR #76](https://github.com/voidbrain/hobo/pull/76) implementation; [PR #111](https://github.com/voidbrain/hobo/pull/111) closing sweep 2026-12-16 · F-008-T05: [PR #68](https://github.com/voidbrain/hobo/pull/68) recorded; [PR #111](https://github.com/voidbrain/hobo/pull/111) closing sweep 2026-12-16 · F-008-T06: [PR #78](https://github.com/voidbrain/hobo/pull/78) implemented; [PR #107](https://github.com/voidbrain/hobo/pull/107) closing sweep 2026-12-16 · F-008-T07: [PR #78](https://github.com/voidbrain/hobo/pull/78) recorded; [PR #86](https://github.com/voidbrain/hobo/pull/86) recorded; [PR #107](https://github.com/voidbrain/hobo/pull/107) closing sweep 2026-12-16 · F-008-T08: [PR #115](https://github.com/voidbrain/hobo/pull/115) recorded (audit 2026-12-20); [PR #134](https://github.com/voidbrain/hobo/pull/134) recorded · F-008-T09: [PR #115](https://github.com/voidbrain/hobo/pull/115) recorded (audit 2026-12-20); [PR #142](https://github.com/voidbrain/hobo/pull/142) recorded · F-008-T11: [PR #137](https://github.com/voidbrain/hobo/pull/137) recorded · F-008-T12: [PR #146](https://github.com/voidbrain/hobo/pull/146) recorded · F-008-T13: [PR #144](https://github.com/voidbrain/hobo/pull/144) recorded · F-008-T14: [PR #145](https://github.com/voidbrain/hobo/pull/145) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-11-25 |
| Verification | Pending |
| Reviewed | 2026-11-25 |

</details>

---

### <a id="b-023"></a>[🐞 B-023](#top)

**README names the backup command and says NERV's connection is still to be made**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔹 P3 | 🟢 Small | 0 h | — | — | — | — | — |

💻 **→** Next: all steps closed; verify and close the record.

| | |
|---|---|
| **Issue** | README.md says NERV reads and changes trips, although the lasting connection (F-037-T02) is planned, and does not name npm run backup and its schedule templates (F-019). |
| **Reproduce** | Read README.md beside the code, npm and the step records on origin/main (2026-12-23); compare with package.json and docs/DESIGN.md, Backup. |
| **Check** | README says NERV can, and names the backup command with a link to its section. |

**Steps**

| Effort | Step | Estimate | Actual | Remaining | Status | PRs |
|---|---|---|---|---|---|---|
| — | **Total** | — | 0 h (0 of 1 steps recorded) | 0 h | 1 of 1 completed | |

<details><summary>Done steps (1)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="b-023-t01"></a>B-023-T01 — README names the backup command and says NERV's connection is still to be made | — | 0 h | Completed | [PR #151](https://github.com/voidbrain/hobo/pull/151) recorded; [PR #159](https://github.com/voidbrain/hobo/pull/159) recorded |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/B-023.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: B-023-T01: [PR #151](https://github.com/voidbrain/hobo/pull/151) recorded; [PR #159](https://github.com/voidbrain/hobo/pull/159) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-22 |
| Verification | Pending |
| Reviewed | 2026-12-22 |

</details>

---

### <a id="b-027"></a>[🐞 B-027](#top)

**The MCP read tools refuse an argument they do not know**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔹 P3 | 🟢 Small | 0.5 h | — | — | 🤖 | — | — |

💻 **→** Next: B-027-T01 — Check argument names once for every MCP tool (Implemented; verification pending).

| | |
|---|---|
| **Issue** | list_places, get_trip and trip_totals declare additionalProperties false but ignore an unknown argument. A misspelled day gives the totals of the whole trip, a misspelled category every place. The write tools already refuse it by name (F-018-T02). |
| **Reproduce** | Call trip_totals with trip and dya 2026-08-01: the answer has scope 'whole trip' and no error. Call list_places with catgory: every place comes back. |
| **Check** | Each tool refuses an argument its schema does not name, by that name, in the wording hobo_add_place_to_trip uses; known arguments work as now. |

**Steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Areas | PRs |
|---|---|---|---|---|---|---|---|
| 🟢 Small | <a id="b-027-t01"></a>B-027-T01 — Check argument names once for every MCP tool | — | 0 h | 0.5 h | Implemented; verification pending | trips | [PR #163](https://github.com/voidbrain/hobo/pull/163) opened by NERV from coding/b-027-t01-950de397 |
| 🟢 Small | **Total** | — | 0 h (0 of 1 steps recorded) | 0.5 h | 0 of 1 completed | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/B-027.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: B-027-T01: [PR #163](https://github.com/voidbrain/hobo/pull/163) opened by NERV from coding/b-027-t01-950de397. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-28 |
| Verification | Pending |
| Reviewed | 2026-12-28 |

</details>

---

### <a id="b-028"></a>[🐞 B-028](#top)

**Changing a place's image list keeps files and list in step**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔹 P3 | 🟢 Small | 0.75 h | — | — | 🤖 | — | — |

💻 **→** Next: B-028-T01 — Accept only the place's own images in a PATCH and clean up the removed ones (Implemented; verification pending).

| | |
|---|---|
| **Issue** | PATCH /api/places/:id accepts any image names: one with no file, or one of another place. Names taken out of the list leave their file and credit behind, while DELETE of the image removes both. No page sends this field today; only a direct caller of the local API does. |
| **Reproduce** | PATCH the image list to one invented name: 200, and the image answers 404. Upload a photo, then PATCH an empty list: 200, and the file is still in the images folder. |
| **Check** | A PATCH can only reorder or remove images the place has; a removed one loses its file and credit when no place uses it; any other name is a 400. |

**Steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Areas | PRs |
|---|---|---|---|---|---|---|---|
| 🟢 Small | <a id="b-028-t01"></a>B-028-T01 — Accept only the place's own images in a PATCH and clean up the removed ones | — | 0 h | 0.75 h | Implemented; verification pending | trips | [PR #164](https://github.com/voidbrain/hobo/pull/164) opened by NERV from coding/b-028-t01-b2f2c5ab |
| 🟢 Small | **Total** | — | 0 h (0 of 1 steps recorded) | 0.75 h | 0 of 1 completed | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/B-028.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: B-028-T01: [PR #164](https://github.com/voidbrain/hobo/pull/164) opened by NERV from coding/b-028-t01-b2f2c5ab. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-28 |
| Verification | Pending |
| Reviewed | 2026-12-28 |

</details>

---

### <a id="b-029"></a>[🐞 B-029](#top)

**Saved photos keep only the parts an image needs**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔹 P3 | 🟢 Small | 1 h | — | — | 🤖 | — | — |

💻 **→** Next: B-029-T01 — Keep a list of needed image parts instead of a list of removed ones (Implemented; verification pending).

| | |
|---|---|
| **Issue** | PNG and WebP photos are cleaned by a list of known metadata parts to remove, so a part not on the list is stored and also served on the share page. DESIGN.md promises that EXIF, GPS, XMP and comments are gone; other containers for such data pass. |
| **Reproduce** | Upload a PNG with a text part and a private part, both with invented text: the first is gone, the second is in the stored file. The same with an unlisted WebP part (sanitizeImage). |
| **Check** | PNG and WebP keep a named list of parts needed to show the picture (colour, transparency and animation included) and drop every other; pictures look the same; photos saved before are cleaned when they are served on the share page, as now. |

**Steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Areas | PRs |
|---|---|---|---|---|---|---|---|
| 🟢 Small | <a id="b-029-t01"></a>B-029-T01 — Keep a list of needed image parts instead of a list of removed ones | — | 0 h | 1 h | Implemented; verification pending | trips | [PR #165](https://github.com/voidbrain/hobo/pull/165) opened by NERV from coding/b-029-t01-291dec03 |
| 🟢 Small | **Total** | — | 0 h (0 of 1 steps recorded) | 1 h | 0 of 1 completed | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/B-029.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: B-029-T01: [PR #165](https://github.com/voidbrain/hobo/pull/165) opened by NERV from coding/b-029-t01-291dec03. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-28 |
| Verification | Pending |
| Reviewed | 2026-12-28 |

</details>

---

### <a id="f-009"></a>[✨ F-009](#top)

**Multi-user editing (deferred)**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔹 P3 | 🟢 Small | 0.25 h owner | [F-008-T05](#f-008-t05) | — | — | — | ⏳ 🤔 |

💻 **→** Next: F-009-T01 — Owner decides whether and when to plan multi-user editing (Planned).

| | |
|---|---|
| **Issue** | Editing a trip with others is wanted later, not now. It needs a hosted or shared backend, which Hobo deliberately does not have at first. |
| **Reproduce** | — |
| **Check** | The owner decides whether and when to build it, after share and export (F-008); then this record gets its step plan. |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | Who | PRs |
|---|---|---|---|---|---|---|---|---|:---:|---|
| 🟢 Small | <a id="f-009-t01"></a>F-009-T01 — Owner decides whether and when to plan multi-user editing | 0 h | 0 h | 0 h agent + 0.25 h owner | Planned | [F-008-T05](#f-008-t05) | — | later | ⏳ 🤔 | [PR #153](https://github.com/voidbrain/hobo/pull/153) recorded |
| 🟢 Small | **Total** | 0 h | 0 h (0 of 1 steps recorded) | 0.25 h owner | 0 of 1 completed | | | | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-009.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-009-T01: [PR #153](https://github.com/voidbrain/hobo/pull/153) recorded. — |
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

### <a id="f-019"></a>[✨ F-019](#top)

**Backup schedule, off-host copy and restore drill for Hobo server data**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔹 P3 | 🟢 Small | 0.5 h owner | [F-037-T02](#f-037-t02) | — | — | ⏳ 🧑‍🔧 | — |

💻 **→** Next: F-019-T03 — Owner: run one restore drill from an off-host Hobo backup (Planned).

| | |
|---|---|
| **Issue** | Hobo stores places, trips, settings and locally saved place images in a Node 24 SQLite database and image directory under `server/data/` (`server/store.ts`, `server/images.ts`). Unlike `𖣂 nerv:F-062`, `🪴 Grover:F-026` and `🚁 FPVBuddy:F-016`, Hobo has no backup command, scheduled snapshot, off-host copy or restore drill; losing the host disk loses saved places, trips and place images. Found during the solution-wide backup inventory (`🚦 coordinator:F-021-T01`). |
| **Reproduce** | Search `server/` and `package.json` for backup, snapshot or `VACUUM INTO`: none exists. |
| **Check** | A consistent SQLite + place-images backup command with retention and an automated restore test (`F-019-T01`); an owner-chosen off-host copy destination and schedule (`F-019-T02`); and one owner restore drill onto a fresh directory proving places, trips and images come back intact (`F-019-T03`). |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | Who | PRs |
|---|---|---|---|---|---|---|---|---|:---:|---|
| 🟢 Small | <a id="f-019-t03"></a>F-019-T03 — Owner: run one restore drill from an off-host Hobo backup | — | 0 h | 0.5 h owner | Planned | [F-037-T02](#f-037-t02) | — | maintenance | ⏳ 🧑‍🔧 | [PR #34](https://github.com/voidbrain/hobo/pull/34) plan; [PR #153](https://github.com/voidbrain/hobo/pull/153) recorded |
| 🟢 Small | **Total** | 2.5 h (2 of 3 steps) | 0 h (0 of 3 steps recorded) | 0.5 h owner | 2 of 3 completed | | | | | |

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
| PR / evidence | Steps: F-019-T01: [PR #34](https://github.com/voidbrain/hobo/pull/34) plan; [PR #72](https://github.com/voidbrain/hobo/pull/72) · F-019-T02: [PR #34](https://github.com/voidbrain/hobo/pull/34) plan; [PR #87](https://github.com/voidbrain/hobo/pull/87) recorded; [PR #110](https://github.com/voidbrain/hobo/pull/110) derived closing 2026-12-16 · F-019-T03: [PR #34](https://github.com/voidbrain/hobo/pull/34) plan; [PR #153](https://github.com/voidbrain/hobo/pull/153) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-02 |
| Verification | Pending |
| Reviewed | 2026-12-02 |

</details>

---

### <a id="f-020"></a>[✨ F-020](#top)

**Reconcile to the current 🦺 Harness release, with built backlog views**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔹 P3 | 🟢 Small | 0.5 h | `project-harness:B-220-T01` | — | ⏳ | — | — |

💻 **→** Next: F-020-T03 — Hold server/ to the registry of shared concepts too (Planned).

| | |
|---|---|
| **Issue** | 🦺 Harness F-140 (NERV owner 2026-12-10, "yes"): every project stops committing docs/BACKLOG.md and builds it on the backlog-views branch, so parallel PRs no longer conflict on it; this project is on Harness 10.27.0, and built views arrive with its reconcile. |
| **Reproduce** | `npm run check:freshness` reports the harness release behind. |
| **Check** | `F-020-T01`: reconciled to the release that ships project-harness:F-140-T01 (APPLY.md, Reconciling); docs/BACKLOG.md no longer tracked, ignored, and published on backlog-views; check:fast and the tests pass. |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | PRs |
|---|---|---|---|---|---|---|---|---|---|
| 🟢 Small | <a id="f-020-t03"></a>F-020-T03 — Hold server/ to the registry of shared concepts too | — | 0 h | 0.5 h | Planned | `project-harness:B-220-T01` | — | maintenance | — |
| 🟢 Small | **Total** | 3 h (1 of 5 steps) | 0 h (0 of 5 steps recorded) | 0.5 h | 4 of 5 completed | | | | |

<details><summary>Done steps (4)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-020-t01"></a>F-020-T01 — Reconcile to the current Harness release, with built backlog views | 3 h | 0 h | Completed | [PR #42](https://github.com/voidbrain/hobo/pull/42) recorded; [PR #43](https://github.com/voidbrain/hobo/pull/43) recorded; [PR #46](https://github.com/voidbrain/hobo/pull/46) recorded; [PR #47](https://github.com/voidbrain/hobo/pull/47) reconciled to 13.1.1: records as JSON, built views, required checks; UI baseline waits on project-harness:F-139-T04; audit.enforce stays off (audit overdue); [PR #51](https://github.com/voidbrain/hobo/pull/51) Harness 13.2.0; [PR #52](https://github.com/voidbrain/hobo/pull/52) Harness 14.0.0; [PR #54](https://github.com/voidbrain/hobo/pull/54) reconciliation sweep: implemented in part; [PR #58](https://github.com/voidbrain/hobo/pull/58) UI baseline moved to F-024-T02; [PR #111](https://github.com/voidbrain/hobo/pull/111) closing sweep 2026-12-16; [PR #116](https://github.com/voidbrain/hobo/pull/116) closing sweep 2026-12-21; [PR #118](https://github.com/voidbrain/hobo/pull/118) closing sweep 2026-12-22 |
| — | <a id="f-020-t02"></a>F-020-T02 — Adopt docs/entities.json, the registry of shared concepts | — | 0 h | Completed | [PR #118](https://github.com/voidbrain/hobo/pull/118) recorded (scoped audit 2026-12-22); [PR #142](https://github.com/voidbrain/hobo/pull/142) recorded |
| — | <a id="f-020-t04"></a>F-020-T04 — One copy of the small checks written twice | — | 0 h | Completed | [PR #146](https://github.com/voidbrain/hobo/pull/146) recorded |
| — | <a id="f-020-t05"></a>F-020-T05 — NERV's trip totals and the Trips page use one definition of legs and totals | — | 0 h | Completed | [PR #143](https://github.com/voidbrain/hobo/pull/143) recorded |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-020.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-020-T01: [PR #42](https://github.com/voidbrain/hobo/pull/42) recorded; [PR #43](https://github.com/voidbrain/hobo/pull/43) recorded; [PR #46](https://github.com/voidbrain/hobo/pull/46) recorded; [PR #47](https://github.com/voidbrain/hobo/pull/47) reconciled to 13.1.1: records as JSON, built views, required checks; UI baseline waits on project-harness:F-139-T04; audit.enforce stays off (audit overdue); [PR #51](https://github.com/voidbrain/hobo/pull/51) Harness 13.2.0; [PR #52](https://github.com/voidbrain/hobo/pull/52) Harness 14.0.0; [PR #54](https://github.com/voidbrain/hobo/pull/54) reconciliation sweep: implemented in part; [PR #58](https://github.com/voidbrain/hobo/pull/58) UI baseline moved to F-024-T02; [PR #111](https://github.com/voidbrain/hobo/pull/111) closing sweep 2026-12-16; [PR #116](https://github.com/voidbrain/hobo/pull/116) closing sweep 2026-12-21; [PR #118](https://github.com/voidbrain/hobo/pull/118) closing sweep 2026-12-22 · F-020-T02: [PR #118](https://github.com/voidbrain/hobo/pull/118) recorded (scoped audit 2026-12-22); [PR #142](https://github.com/voidbrain/hobo/pull/142) recorded · F-020-T04: [PR #146](https://github.com/voidbrain/hobo/pull/146) recorded · F-020-T05: [PR #143](https://github.com/voidbrain/hobo/pull/143) recorded. — |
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
| 🟡 Implemented | 🔹 P3 | 🟢 Small | 0 h | — | — | — | — | — |

💻 **→** Next: all steps closed; verify and close the record.

| | |
|---|---|
| **Issue** | CI runs every step on every PR (1.7 min, 2 jobs, median of eight runs on 2026-12-22), also when only records changed: the verification planner is off here. Owner 2026-12-22 in chat, about running only the tests a change needs: "shouldnt have been already ??", then "on on all". |
| **Reproduce** | Open a PR that changes only docs/work/**: every test step runs. |
| **Check** | A records-only PR skips the heavy steps, says so in the job summary and still reports every check under its own name; any other change, a train, a push to main and a failed plan run everything. |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | PRs |
|---|---|---|---|---|---|---|
| — | **Total** | — | 0 h (0 of 1 steps recorded) | 0 h | 1 of 1 completed | |

<details><summary>Done steps (1)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-035-t01"></a>F-035-T01 — A PR that changes only records skips the heavy CI steps | — | 0 h | Completed | [PR #117](https://github.com/voidbrain/hobo/pull/117) recorded; [PR #148](https://github.com/voidbrain/hobo/pull/148) recorded |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-035.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-035-T01: [PR #117](https://github.com/voidbrain/hobo/pull/117) recorded; [PR #148](https://github.com/voidbrain/hobo/pull/148) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-22 |
| Verification | Pending |
| Reviewed | 2026-12-22 |

</details>

---

### <a id="f-039"></a>[✨ F-039](#top)

**Reconcile 🦺 Harness 14.9.0 to 14.13.0**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔹 P3 | 🟢 Small | 0 h | — | — | — | — | — |

💻 **→** Next: all steps closed; verify and close the record.

| | |
|---|---|
| **Issue** | 🦺 Harness 14.13.0 is out: a safer lander and sweep, claims recovered before they expire, records-only PRs that skip the heavy CI steps. Hobo is on 14.9.0. |
| **Reproduce** | npm run check:freshness lists the template files changed since v14.9.0. |
| **Check** | check-harness --strict matches v14.13.0: every copied file byte-identical with the tag, adapted files carry the template diff with every project line kept; checks and CI green. |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | PRs |
|---|---|---|---|---|---|---|
| — | **Total** | — | 0 h (0 of 2 steps recorded) | 0 h | 2 of 2 completed | |

<details><summary>Done steps (2)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-039-t01"></a>F-039-T01 — Copy the changed files from v14.13.0, reconcile the adapted ones and move the stamp | — | 0 h | Completed | [PR #148](https://github.com/voidbrain/hobo/pull/148) recorded; [PR #150](https://github.com/voidbrain/hobo/pull/150) derived closing 2026-12-23 |
| — | <a id="f-039-t02"></a>F-039-T02 — Harness 14.13.0 to 14.14.0: cleaning up worktrees loses no commit | — | 0 h | Completed | [PR #152](https://github.com/voidbrain/hobo/pull/152) recorded |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-039.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-039-T01: [PR #148](https://github.com/voidbrain/hobo/pull/148) recorded; [PR #150](https://github.com/voidbrain/hobo/pull/150) derived closing 2026-12-23 · F-039-T02: [PR #152](https://github.com/voidbrain/hobo/pull/152) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-22 |
| Verification | Pending |
| Reviewed | 2026-12-22 |

</details>

---

### <a id="f-040"></a>[✨ F-040](#top)

**Draft a trip from one sentence, with every opening hour sourced and dated**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔹 P3 | 🟡 Medium | 2 h | — | — | 🤖 | — | — |

💻 **→** Next: F-040-T01 — Review the trip-planner skill and try its method on one invented trip (Planned).

| | |
|---|---|
| **Issue** | Hobo stores places and trips but the owner plans each day by hand. The trip-planner-skill (https://github.com/skywain/trip-planner-skill, MIT, read at 3f957770c6978180e3a626f5751dabb06c4657de) turns one sentence into an hour-by-hour plan and refuses opening hours without a source and a date. Owner 2026-12-23 in chat: "ok" to a backlog item that tries its method in Hobo. Take the method and its checks, not its eight page designs. Nothing is installed yet. |
| **Reproduce** | Ask for a trip in one sentence: Hobo has no way to make a first draft. |
| **Check** | A decision, with evidence from one invented trip, on whether Hobo takes over the method; if yes, the steps that build it are written here. |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Areas | PRs |
|---|---|---|---|---|---|---|---|
| 🟡 Medium | <a id="f-040-t01"></a>F-040-T01 — Review the trip-planner skill and try its method on one invented trip | — | 0 h | 2 h | Planned | trips | [PR #155](https://github.com/voidbrain/hobo/pull/155) record |
| 🟡 Medium | **Total** | — | 0 h (0 of 1 steps recorded) | 2 h | 0 of 1 completed | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-040.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-040-T01: [PR #155](https://github.com/voidbrain/hobo/pull/155) record. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-23 |
| Verification | Pending |
| Reviewed | 2026-12-23 |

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
