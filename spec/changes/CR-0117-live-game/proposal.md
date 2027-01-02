# CR-0117 Live game: who plays with and against me

- **Type:** baseline · **Status:** verified · **Opened:** 2027-01-02
- **Intent:** once the game runs, one page shows all ten players and my lane within seconds.

## Why

The boss, 2026-12-31: "once the game started, it shows an overview of all players, a small and fast one". It is the last open part of v1. On 2027-01-02: "I am gone for some hours, just keep building features".

## Affected

- IN SCOPE LIVE-001 to LIVE-009. The questions of the preview are answered with the recommendation and written down as A-477 to A-479, so the boss can still turn them round. Not built: the running game on the PC as a second source, and champion select.
- MODIFIED SET-018: the docs explain how the lanes are guessed and where the limits lie.

## Other spec updates

- `design/screens.md`: SCR-live, and its place in the sidebar.
- `product/features.md`: the row and the part LIVE.

## Regression guards

- ACC-011: the limits of Riot SHALL CONTINUE TO be kept (test: `overLimit` of the stand-in stays 0).
- SET-003: a refusal of the live service alone SHALL CONTINUE TO leave the key as valid.
- MATCH-013: the live match of the team, which has the same word, SHALL CONTINUE TO work in the area Team.
- CNTR-010: notes SHALL CONTINUE TO be one and the same on every page.

## Impact

- New: `src/core/live.ts`, `src/main/liveGame.ts`, `src/ui/pages/LiveGame.tsx`, `src/ui/liveGame/`, texts `{en,de}.live.json`.
- Changed: `src/sources/riot.ts` (running game, rank with wins, level), the sidebar, About, Docs.
- Nothing new is stored. Riot is asked for the running game, and once for each player for rank, mastery and level.

## Risks

- Nobody has tried it in a real game. What Riot really sends for hidden players, in the loading screen and in Arena is from its description and from reports (`notes/2027-01-01-live-game-research.md`).
- Riot finds no game for some queues. The page says so and leads to Porofessor.

## History

- 2027-01-02 opened and approved: the boss asked for it, and wants the work to go on
- 2027-01-02 verified
