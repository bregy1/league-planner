# CR-0067 Strengths instead of Statistics

- **Type:** change · **Status:** verified · **Opened:** 2026-12-31
- **Intent:** The page Statistics becomes "Strengths": what a player does better and worse than the direct lane opponents, and what to work on first.

## Why

The boss, 2026-12-31: "the statistics page is a bit useless … We could go a bit away from tables and go more with 'what do u struggle the most against' or a general 'strengths' and 'weaknesses' … idea is, player can have a look and see what he should improve." After the preview the boss chose on the same day the blocks A and B (work on this first, strengths and weaknesses), C (what you struggle against), D (your champions compared), F (ganked and solo killed) and G (the whole team). E (trend of one measure) was not chosen.

What can be said honestly was measured first on the stored matches: `notes/2026-12-31-strengths.md`.

## Regression guards

- STAT-017 on SCR-champion: hardest and best matchups SHALL CONTINUE TO be there.
- STAT-011: all played champions SHALL CONTINUE TO be reachable from the profile ("Show all").
- STAT-001, STAT-002, STAT-032: which games count, and the choice of seasons, SHALL CONTINUE TO work as before.
- ACC-012: no match SHALL be asked for again without a click of the player (STAT-044).
- NFR-PERF-001: a click on a tab, role or season SHALL CONTINUE TO show its numbers within 200 ms.

## Impact

`src/ui/pages/Statistics.tsx` and what only it needs (deleted), a new page with its own maths in `src/core`, a new table for the ten measures of both lane opponents, filled once from the stored answers of Riot (as `lane_stat`), the page of the team, the profile of a player, SCR-maths, both languages. The tick of SET-021 goes with the page it hides.

## Other spec updates

- `design/screens.md`: SCR-statistics becomes SCR-strengths; SCR-teams, SCR-profile, SCR-settings, SCR-maths.
- `product/enemy-team-and-comparison.md`, SCOUT-021.S1: names the page Strengths in place of Statistics.
- `product/overview-and-graphs.md`: the line of screens at the top and the scenarios that name SCR-statistics name SCR-strengths, or go with the page.
- Mockup: `design/mockups/statistics.html`, blocks A, B, C, D, F and G.

## History

- 2026-12-31 opened and approved: the boss chose the blocks after the preview, and that older matches are asked again for the kills
- 2027-01-01 SET-018 keeps its scenarios S6 to S8 of CR-0055, which an earlier delta had left out by mistake; NFR-PERF-001.S2 names SCR-strengths and is part of the delta now. No change of behaviour
- 2027-01-01 verified
