# CR-0011 Enemy team and comparison

- **Type:** baseline, with two changes · **Status:** closed · **Opened:** 2026-12-28
- **Intent:** The player enters the next opponent and sees both teams side by side: what they play, what is worth a ban, and what we answer.

## Why

Asked for by the boss on 2026-12-28; needed for the match in the middle of January 2027. Mockup `design/mockups/team.html` shown the same day; the boss answered "Build it".

## Affected

- **IDs:** IN SCOPE SCOUT-001 to SCOUT-021 · MODIFIED ACC-013, CNTR-001
- **Screens:** SCR-teams, SCR-comparison (new); SCR-shell (two areas)

## Regression guards

- STAT-001 to STAT-023, POOL-001 to POOL-010, CNTR-003 to CNTR-013: every number of the own pages SHALL CONTINUE TO be the same, whatever teams are stored. (test: `tests/logic/apart.test.ts`, compares every call of the service)
- ACC-008 to ACC-012: the own update SHALL CONTINUE TO come first and to keep Riot's limits. (test: `tests/logic/sync.test.ts`)
- ACC-009: an account added in the sidebar SHALL CONTINUE TO load all its games, also when it was in a team before. (test: `tests/logic/sync.test.ts`)
- SET-008, SET-010: existing data files SHALL CONTINUE TO open and to move, and the change of the tables only adds. (tests: `tests/logic/store.test.ts`, `tests/app/storage.spec.ts`)
- NFR-PRIV-001: only the sources of ADR-0003 SHALL CONTINUE TO be contacted. (tests: `tests/logic/`, `tests/app/`)
- NFR-PERF-001: a click SHALL CONTINUE TO be answered within 200 ms with 5,000 own matches and 1,500 of teams, also on the new pages. (test: `tests/app/speed.spec.ts`)

## Risks

- Data of other people reaches an own page: one test compares all own pages with and without teams.
- Deleting a team deletes too much: one transaction, and a test that compares all other tables row by row.
- Riot changes its rules in January 2027 (announced): several choices with reasons, no order, no number for strength.
- Loading times are calculated, not measured with a real key.

## History

- 2026-12-28 opened and approved: mockup and rules accepted by the boss; small choices recorded as A-73 to A-84
- 2026-12-28 built and verified; independent reviews of the loader, the maths and both pages found faults, all fixed
- 2026-12-28 closed (spec v6.0)
