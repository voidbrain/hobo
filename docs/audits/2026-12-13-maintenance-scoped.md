# Audit: maintenance-scoped, 2026-12-13

## Baseline

Commit `e04bea9e86c71a3d61baa7348f7afcde94cce549`; scoped audit (security, delivery). Not a full audit: code, logic, tests, documentation, harness and backlog are not reviewed here.

## Scope and method

Run because the periodic audit was due (last 2026-11-25, every 7 days) together with the coordinator's due maintenance activities for Hobo on 2026-12-13: security alerts, dependency currency and scheduled workflows. Method: every open Dependabot and code-scanning alert read with `gh api`; `npm audit` before and after the lockfile bump; the scheduled Maintenance freshness runs and the failed logs; `node tools/maintenance.mjs check` on the baseline; the latest main CI, CodeQL and Backlog views runs.

## Results

| Area | Result | Evidence | Limits |
|---|---|---|---|
| security | checked | 4 Dependabot alerts (cross-spawn #2-#4, css-what #7, dev and transitive) and 1 code-scanning alert read; lockfile moved to cross-spawn 7.1.2 and css-what 8.1.0; `npm audit` 0 vulnerabilities | Static alerts and advisories only; no penetration test; the OpenRouteService key handling not re-reviewed |
| delivery | checked | Scheduled Maintenance freshness passed daily 2026-12-05 to 2026-12-09 and failed 2026-12-11 to 2026-12-13 with "Maintenance review missing, stale"; the receipt was refreshed 2026-12-13 20:46 UTC in #47 and `maintenance.mjs check` passes on the baseline; main CI, CodeQL and Backlog views green | The 2026-12-14 scheduled run not yet seen; no deploy checked |

## Findings

1. Dependabot #2, #3, #4 (cross-spawn) and #7 (css-what): fixed by the lockfile bump in this PR (B-002); supersedes Dependabot PRs #44 and #45.
2. Code-scanning #1 (js/regex-injection in the copied `tools/work-usage.mjs`): the input is validated before the pattern is built; the fix belongs to the template (project-harness:B-142) and arrives with the next reconcile.
3. Scheduled Maintenance freshness failures 2026-12-11 to 2026-12-13: cause was the stale maintenance receipt, refreshed in #47. F-016-T04's acceptance (a passing scheduled run on or after 2026-11-27) was met on 2026-12-05.

## Recommendations

Reconcile the harness release that carries project-harness:B-142 when it is published.

## Backlog references

B-002 (alerts), F-016-T04 (scheduled run), project-harness:B-142.

## Checks performed

`gh api` alerts; `npm audit`; `gh run list --event schedule`; `gh run view --log-failed`; `node tools/maintenance.mjs check`; the repository's checks before the PR.

## Deferred work

A full audit (code, logic, tests, documentation, harness, backlog) is still due.

## Limits

Scoped to security and delivery; alert counts as of 2026-12-13.
