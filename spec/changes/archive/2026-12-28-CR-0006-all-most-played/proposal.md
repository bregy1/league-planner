# CR-0006 See all champions under "Most played"

- **Type:** change · **Status:** closed · **Opened:** 2026-12-28
- **Intent:** The player opens the list "Most played" on the overview up to all their champions.

## Why

Boss, 2026-12-28: "In the 'most played' table, I like to be able to expand it, so to see all in the end".

## Affected

- **IDs:** MODIFIED STAT-011
- **Screens:** SCR-overview

## Regression guards

- STAT-015: WHEN the player activates one of their own champions in this list, THE SYSTEM SHALL CONTINUE TO open its page. (STAT-015.S1; test: `tests/app/champion.spec.ts`)
- STAT-020: THE SYSTEM SHALL CONTINUE TO show solo, flex and roles next to the list. (STAT-020.S1; test: `tests/app/champion.spec.ts`)
- STAT-021: THE SYSTEM SHALL CONTINUE TO show the picture of the most played champion. (STAT-021.S1; test: `tests/app/champion.spec.ts`)

## Other spec updates

Already in place: `product/assumptions.md`, A-48 new.

When closing: `design/screens.md`: SCR-statistics is reached from "Open statistics" on SCR-overview; SCR-overview lists seven of the most played champions, or all.

## Impact

- **How scanned:** 2026-12-28, all files with STAT-011 or `mostPlayed`.
- **Code:** `src/main/service.ts`, `src/ui/pages/Overview.tsx`, `src/ui/style.css`, `src/ui/i18n/`
- **Tests:** `tests/logic/statistics.test.ts`, `tests/app/statistics.spec.ts`

## History

- 2026-12-28 opened and approved: the boss asked for exactly this; the small choices are recorded as A-48
- 2026-12-28 verified: see the log in `tasks.md`
- 2026-12-28 closed (spec v3.0)
