# CR-0003 Trends, breakdown and filters

- **Type:** change · **Status:** closed · **Opened:** 2026-12-27
- **Intent:** The player sees how their numbers develop and where they come from, for the period, queue and role they choose.

## Why

Slice 2 of the build order: the app replaces the visit to a stats site.

## Scope

- Filters for period, queue and role, and what "season" means.
- Gold difference at 15 minutes: loading, key number, column in every table.
- Trend over the last 20 games, on both pages.
- New page SCR-statistics with the breakdown table; most played champions on SCR-overview.

## Out of scope

- A click on a row of the breakdown opens nothing yet; champion and matchup pages come with slices 3 and 4.
- Gold of games before the current season (A-31).

## Affected

- **Areas and IDs:** ADDED ACC-014, STAT-007 to STAT-014 · MODIFIED STAT-001, STAT-003, STAT-005, NFR-PERF-001
- **Screens, journeys:** SCR-shell, SCR-overview, SCR-statistics (new); J-01, J-02

## Regression guards

- ACC-008: WHEN matches are being loaded and the player presses "Update", THE SYSTEM SHALL CONTINUE TO run only one update. (ACC-008.S3; test: `tests/logic/sync.test.ts`)
- ACC-011: THE SYSTEM SHALL CONTINUE TO send no more requests than Riot allows, now with twice as many. (ACC-011.S3; test: `tests/logic/sync.test.ts`)
- ACC-011: WHEN an update finds nothing new, THE SYSTEM SHALL CONTINUE TO ask only for one list and the rank per account. (ACC-011.S4; test: `tests/logic/sync.test.ts`)
- ACC-013: THE SYSTEM SHALL CONTINUE TO keep every stored match when the app is updated: the data file gets a third version. (ACC-013.S1; test: `tests/logic/store.test.ts`)
- STAT-006: WHEN there is no counted game at all, THE SYSTEM SHALL CONTINUE TO name the reason, not the filters. (STAT-006.S1 to S4; test: `tests/logic/overview.test.ts`)

## Other spec updates

Already in place:

- `product/assumptions.md`: A-28 to A-35 new; A-25: loading the gold leaves two tenths of Riot's limit free
- `design/screens.md`: entry for SCR-statistics

When closing:

- `product/assumptions.md`: A-20 → "Replaced by the filters of slice 2 (STAT-007): the default is the season (A-03)"
- `product/overview-and-graphs.md`: second paragraph of the introduction goes; screens line gets SCR-statistics
- `product/journeys.md`: J-01 step 5 gets STAT-010 and STAT-011, J-02 step 3 STAT-007, STAT-012
- `product/glossary.md`: Gold difference at 15 (GD@15), Season, Trend, Breakdown
- `design/screens.md`: SCR-overview gets filters, trend, most played and the state "nothing matches the filters"; SCR-shell gets the progress of the gold and the page Statistics; introduction
- `tech/architecture.md`: table `match_course`, loading order, what is kept from a game's course

## Impact

- **How scanned:** 2026-12-27, reading all files that carry STAT-, ACC-008 to ACC-013 and NFR-PERF-001.
- **Code:** `src/core/stats.ts`, `src/core/types.ts`, `src/data/`, `src/main/sync.ts`, `src/main/service.ts`, `src/sources/riot.ts`, `src/ui/` (new page, chart, filters)
- **Tests to change:** those that count requests or call the overview without filters; the stand-in for Riot learns timelines

## Risks

- **The boss's real data** is in the file that gets a new version. The change only adds; a test does it with a filled file of the version before.
- **Real timelines** are only known from the community description. The app takes the minute nearest to 15:00 and shows "–" when there is none.
- **Double the requests.** Limited by A-31; the numbers without gold do not wait.
- **The season ends in about ten days:** patch 17.1 is expected in the first week of January 2027. From then on "Season" starts empty (STAT-008.S2).

## History

- 2026-12-27 drafted; content approved by the boss with "Yes, build step 2" (trend, breakdown, gold difference, filters; gold only for the current season, in the background)
- 2026-12-27 approved: no open point left, small choices recorded as A-28 to A-34
- 2026-12-27 while building: A-35 added, A-25 extended, STAT-008.S3 also covers a stored game on a newer patch than the known one
- 2026-12-27 verified
- 2026-12-27 closed (spec v1.0), after the boss tried it: "Yes, all good"
