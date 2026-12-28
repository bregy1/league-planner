# CR-0009 Matchups and counters

- **Type:** baseline, with one change · **Status:** closed · **Opened:** 2026-12-28
- **Intent:** The player sees what to play into a pick, which opponents are hard, and what to ban.

## Why

Slice 5 of the build order. Mockup `design/mockups/counters.html` shown on 2026-12-28; the boss answered "Build it".

## Affected

- **IDs:** IN SCOPE CNTR-001 to CNTR-012 · MODIFIED POOL-002
- **Screens:** SCR-counter, SCR-matchups, SCR-bans (new); SCR-shell (sidebar, two more sources)

## Regression guards

- POOL-002.S1 to S4: without public numbers the estimate SHALL CONTINUE TO be the same. (test: `tests/logic/pool.test.ts`)
- STAT-017: matchups from own games on SCR-statistics and SCR-champion SHALL CONTINUE TO show own games only. (test: `tests/logic/champion.test.ts`)
- ACC-008 to ACC-011: the update from Riot SHALL CONTINUE TO run and keep its limits, whatever the public sources do. (test: `tests/logic/sync.test.ts`)
- NFR-PRIV-001: only the sources of ADR-0003 SHALL CONTINUE TO be contacted; OP.GG and Lolalytics are on its list. (tests: `tests/logic/`, `tests/app/`)
- SET-008, SET-010: existing data files SHALL CONTINUE TO open and to move. (tests: `tests/logic/store.test.ts`, `tests/app/storage.spec.ts`)
- NFR-PERF-001: a click SHALL CONTINUE TO be answered within 200 ms with 5,000 matches, also on the new pages. (test: `tests/app/speed.spec.ts`)

## Risks

- Lolalytics changes its page at any time: read strictly, keep the stored numbers, go on with OP.GG (CNTR-012).
- The data file gets a new version (tables only added).
- OP.GG's limits are unknown: one request at a time with a pause, 24 hours of silence after a refusal.

## History

- 2026-12-28 opened and approved: mockup and rules accepted by the boss; small choices recorded as A-59 to A-67
- 2026-12-28 during the build: CNTR-008 says that a click chooses the row; CNTR-009 names the two pages that show marks, as in the approved mockup (A-68)
- 2026-12-28 after the second review: CNTR-004.S3, CNTR-005.S2 and CNTR-010.S2 say more exactly what the page shows; no change of meaning
- 2026-12-28 verified: two independent reviews, 344 tests
- 2026-12-28 closed (spec v4.0): the boss tried it
