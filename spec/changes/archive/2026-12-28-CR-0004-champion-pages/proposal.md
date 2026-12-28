# CR-0004 Champion pages and a look that leads the eye

- **Type:** change · **Status:** closed · **Opened:** 2026-12-28
- **Intent:** The player opens a champion and sees at a glance how they do on it and against whom.

## Why

After using slice 2 the boss said: the total graph says little, graphs belong to one champion; the boxes blend into each other; the page needs an eye-catcher; solo and flex should be told apart; and they want to see against which champions they do badly and well, not only in lane.

## Scope

- New page SCR-champion: picture, key numbers against the own average, hardest and best matchups, after the lane, game length, games.
- Hardest and best matchups over all champions on SCR-statistics, in place of the trend.
- Solo, flex and roles on SCR-overview, in place of the trend.
- New look for the whole app: large picture with one large number, a colour per kind of box.

## Out of scope

- Counters from public sources; they come with slice 5 and get their own column in the matchups.
- Lead by minute and estimate by game (graphs 1 and 2 of the mockup): shown to the boss, not chosen.
- Own duo with a team mate: belongs to the team area.

## Affected

- **Areas and IDs:** ADDED STAT-015 to STAT-022 · MODIFIED STAT-007, NFR-PERF-001 · REMOVED STAT-010
- **Screens, journeys:** SCR-shell, SCR-overview, SCR-statistics, SCR-champion (new); J-01, J-02, J-03

## Regression guards

- STAT-003, STAT-004: THE SYSTEM SHALL CONTINUE TO show every key number with its explanation and its comparison with the last 20 games on SCR-overview. (STAT-003.S4, STAT-004.S1; tests: `tests/app/accounts.spec.ts`, `tests/logic/overview.test.ts`)
- STAT-012 to STAT-014: THE SYSTEM SHALL CONTINUE TO group and sort the breakdown. (tests: `tests/app/statistics.spec.ts`)
- NFR-ACC-001: THE SYSTEM SHALL CONTINUE TO have a text contrast of at least 4.5 to 1, now on coloured boxes. (NFR-ACC-001; test: `tests/app/access.spec.ts`)
- NFR-PRIV-001: THE SYSTEM SHALL CONTINUE TO contact only the known sources; the large pictures come from Data Dragon too.

## Other spec updates

Already in place:

- `product/features.md`: build order; slice 3 is this one, the champion pool moves to slice 4 and everything after it by one
- `product/assumptions.md`: A-36 to A-40 new
- `design/mockups/champion-page.html`

When closing:

- `product/assumptions.md`: A-32 and A-35 → "Dropped with the trend (CR-0004)"
- `product/features.md`: STAT list: trend → champion page, matchups, solo and flex
- `product/journeys.md`: J-01 step 5 without STAT-010, with STAT-020; J-02 step 3 with STAT-017; J-03 gets a first step: opens a champion and sees where it goes well and badly (STAT-016 to STAT-019)
- `product/glossary.md`: Trend out; Matchup covers any enemy; Duo, Hardest and best matchups new
- `design/screens.md`: SCR-champion new; SCR-overview, SCR-statistics, SCR-shell
- `design/direction.md`: rule 4 (eye-catcher), rule 6 (colours of the boxes), the list "Never"
- `design/tokens.md`: new ground, box colours, large number

## Impact

- **How scanned:** 2026-12-28, all files with STAT-007, STAT-010 or NFR-PERF-001, and all users of the chart.
- **Code:** `src/core/stats.ts`, `src/core/types.ts`, `src/data/store.ts`, `src/main/` (service, pictures, main, preload), `src/sources/dataDragon.ts`, `src/ui/`; `src/core/axis.ts` and `src/ui/TrendChart.tsx` go
- **Tests:** trend tests go with the requirement; new ones for the added scenarios
- **Data file:** unchanged; everything needed is already stored

## Risks

- **Few games per opponent.** Sorted by win rate, a single lost game stands near the top. The boss decided to see all; the number of games stands next to it, and among equal win rates more games come first.
- **Speed:** "any enemy" reads five times as many players. Measured with 5,000 matches.
- **The gold difference** exists only for games of the current season (A-31).

## History

- 2026-12-28 drafted; content and look approved by the boss with two rounds of mockups ("yeah this starts to look good, especially the image is nice! I also like to see best matchups"; champion page before champion pool; "just show all, sorted by win rate")
- 2026-12-28 approved: no open point left, small choices recorded as A-36 to A-40
- 2026-12-28 verified: see the log in `tasks.md`; the review added A-41 and A-42
- 2026-12-28 back to in-progress: the boss tried it and asked for a smarter order of the matchups ("only show on top if 5 or more games and usually sort it down when it is only 1 matchup"); STAT-017.S1 and S2 changed, S9 and S10 new, A-43; "I really like to see the match played a bit more, just highlight it slightly": part of S9
- 2026-12-28 verified again
- 2026-12-28 closed (spec v2.0)
