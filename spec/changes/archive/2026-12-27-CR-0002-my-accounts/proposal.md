# CR-0002 My accounts, one picture

- **Type:** baseline · **Status:** closed · **Opened:** 2026-12-27
- **Intent:** The player adds their accounts and sees one set of numbers from the ranked games of all of them.

## Why

Slice 1 of the build order and the core of the product: one win rate over all accounts.

## Scope

- Accounts: add, remove, order, tick, rank, name.
- Update queue for Riot with as few requests as possible, progress, continuing after a break.
- Overview with key numbers, comparison with the last 20 games, and recent games.
- What happens when the key ends or changes.

## Out of scope

- Trend, breakdown, champions, gold difference and filters (slice 2).
- Timelines. They would double the number of requests and are needed from slice 2.

## Affected

- **Areas and IDs:** SET-003, SET-004, ACC-001 to ACC-013, STAT-001 to STAT-006
- **Screens, NFRs, ADRs, journeys:** SCR-shell, SCR-add-account, SCR-overview, SCR-settings; NFR-PERF-001, NFR-OFFL-001; ADR-0002, ADR-0003; J-01, J-02

## Regression guards

- SET-002: WHEN a key is rejected, THE SYSTEM SHALL CONTINUE TO keep the earlier key in use. (SET-002.S2; test: `tests/logic/service.test.ts`)
- SET-008: WHEN the data file is damaged or newer, THE SYSTEM SHALL CONTINUE TO leave it unchanged. (SET-008.S1, S2; test: `tests/logic/store.test.ts`)
- NFR-SEC-001: THE SYSTEM SHALL CONTINUE TO send the key only to Riot, now at several addresses. (NFR-SEC-001.S3; test: `tests/logic/service.test.ts`)
- NFR-PRIV-001: THE SYSTEM SHALL CONTINUE TO contact only the listed sources. (NFR-PRIV-001.S1; test: `tests/app/first-start.spec.ts`)

## Other spec updates

Already in place:

- `product/assumptions.md`: A-24 made precise, A-27 new
- `design/screens.md`: `account.add.wait` in SCR-add-account, "no games loaded yet" in SCR-overview, smallest window in SCR-shell

## Impact

- **How scanned:** 2026-12-27, reading all files of slice 0. `src/sources/riot.ts`, `src/data/`, `src/main/service.ts`, `src/main/main.ts` and `src/ui/` grow; the stand-in for Riot in the tests is extended. The data file gets a second migration; the table for matches is still empty.

## Risks

- Only the boss can test with a real key. Riot's answers are taken from the community description; a stand-in plays Riot in the tests.
- 5,000 matches must stay fast (NFR-PERF-001); measured in the running app.

## History

- 2026-12-27 drafted from the approved requirements of slice 1
- 2026-12-27 approved and started: "Yes, build step 1"
- 2026-12-27 verified; open until the boss has tried it with a real key
- 2026-12-27 closed (spec v0.2), after the boss tried it with a real key: "Yes, all good"
