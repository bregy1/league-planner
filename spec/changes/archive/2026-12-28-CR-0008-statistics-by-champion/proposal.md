# CR-0008 Statistics for one own champion

- **Type:** change · **Status:** closed · **Opened:** 2026-12-28
- **Intent:** The player sees all statistics, above all those per opponent, for one of their champions.

## Why

Boss, 2026-12-28: "I like the percentage win or lose per opponent of course, but I would like to map that knowledge to a specific champion I play. In general these are okay infos, and we keep it, but ideally can be selected also for a champ."

## Affected

- **IDs:** ADDED STAT-023
- **Screens:** SCR-statistics

## Regression guards

- STAT-012, STAT-017: with "All champions" the numbers SHALL CONTINUE TO be those of all champions. (tests: `tests/logic/statistics.test.ts`, `tests/logic/champion.test.ts`)
- STAT-007.S4, S5: period, queue and role SHALL CONTINUE TO be shared between the pages. (test: `tests/app/statistics.spec.ts`)
- STAT-011.S2: "Open statistics" SHALL CONTINUE TO open the table with all champions. (test: `tests/app/statistics.spec.ts`)
- NFR-PERF-001.S2: a filter SHALL CONTINUE TO be answered within 200 ms with 5,000 matches. (test: `tests/app/speed.spec.ts`)

## Other spec updates

Already in place: `product/assumptions.md`, A-58 new.

When closing: `design/screens.md`: SCR-statistics has a filter for the own champion.

## Impact

- **How scanned:** 2026-12-28, all files with `getStatistics`.
- **Code:** `src/core/types.ts`, `src/main/{service,main,preload}.ts`, `src/ui/pages/Statistics.tsx`, `src/ui/PageBar.tsx`, `src/ui/App.tsx`, `src/ui/i18n/`
- **Tests:** `tests/logic/statistics.test.ts`, `tests/app/statistics.spec.ts`, `tests/app/speed.spec.ts`

## History

- 2026-12-28 opened and approved: the boss asked for exactly this; the small choices are recorded as A-58
- 2026-12-28 verified
- 2026-12-28 closed (spec v3.2): the boss tried it
