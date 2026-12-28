# CR-0010 Clearer counters and learning list

- **Type:** change · **Status:** closed · **Opened:** 2026-12-28
- **Intent:** The player sees at once what stands behind a number, and finds a champion without scrolling through a list.

## Why

Notes of the boss after trying the counters, 2026-12-28 (`product/features.md`, "Next: notes from trying the app").

## Affected

- **IDs:** ADDED CNTR-013 · MODIFIED CNTR-007, CNTR-008, POOL-005, POOL-007 · REMOVED CNTR-011
- **Screens:** SCR-counter, SCR-matchups, SCR-pool (changed); SCR-bans (removed)

## Out of scope

- Bans and picks of a whole team: come with the picking section (DRAFT).
- Filter by kind of champion (mage, tank …) in the learning list: only roles for now (A-71).

## Regression guards

- CNTR-004, CNTR-005: with "Include my results" ticked, every number SHALL CONTINUE TO be the same as before. (test: `tests/logic/counters.test.ts`)
- CNTR-009, CNTR-010: marks and notes SHALL CONTINUE TO be kept and shown, ticked or not. (tests: `tests/app/counters.spec.ts`)
- CNTR-006.S1: the search for the enemy SHALL CONTINUE TO offer nothing before something is typed. (test: `tests/app/counters.spec.ts`)
- POOL-006: the comparison of rating and results SHALL CONTINUE TO use the same limits. (test: `tests/logic/pool.test.ts`)
- NFR-PERF-001: a click SHALL CONTINUE TO be answered within 200 ms with 5,000 matches. (test: `tests/app/speed.spec.ts`)

## Other spec updates

Already in place: `product/assumptions.md`, A-70 to A-72 new.

When closing:

- `design/screens.md`: SCR-bans and its line in the inventory go; SCR-counter and SCR-matchups get "Include my results" at the top; SCR-matchups has a search for the own champion; the dialog "Add champion" of SCR-pool has a choice of the role.
- `product/assumptions.md`: A-68 no longer names the page "Bans".
- `design/direction.md`: "Bans" leaves the pages of Solo.
- `product/matchups-and-counters.md`: the introduction and the head no longer name bans and SCR-bans.
- `product/features.md`: the line about bans under CNTR and in the build order goes, and so does the section "Next: notes from trying the app".

## Impact

- **How scanned:** 2026-12-28, all files with "ban", `ChampionSearch`, `Rating` and `getMatchups`.
- **Code:** `src/core/{counters,pool,types}.ts`, `src/main/{service,main,preload,inputs}.ts`, `src/ui/` (counter pages, search, learning dialog, rating, sidebar, texts)
- **Tests:** `tests/logic/{counters,counterLoad}.test.ts`, `tests/app/{counters,pool,access,speed}.spec.ts`
- The formula for bans stays described in ADR-0005 (5) for the picking section; the code is in the history up to `c60b467`.

## History

- 2026-12-28 opened and approved: the boss asked for these changes; the small choices are recorded as A-70 to A-72
- 2026-12-28 built and verified; an independent review found one real fault (the marked champion could be scrolled out of sight) and seven small ones, all fixed
- 2026-12-28 closed (spec v5.0): the boss tried it, "sure looks good"
