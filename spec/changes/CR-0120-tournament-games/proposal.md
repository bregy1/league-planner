# CR-0120 Tournament games, one by one

- **Type:** change · **Status:** verified · **Opened:** 2027-01-02
- **Intent:** every tournament game of a team stands in a list and opens like any other game.

## Why

The boss, 2027-01-01, on what the area Team is for: "Tournament match history". And 2027-01-02: "i actually want matches to be opened in a new tab, so i can open multiple matches", "just keep building features". The part "Tournament stats" counts these games (SCOUT-054), but nobody can look at one of them. Since CR-0119 a game names the moments that decided it, which is worth most for the games of the league: our last one, and the last ones of the next enemy.

Everything is stored already, so it costs no request.

## Affected

- ADDED SCOUT-063, MATCH-014
- No requirement changes. A game opens as GAME-001 to GAME-013 say.

## Other spec updates

- `design/screens.md`: SCR-facts, part "Tournament stats": the box "Games"; SCR-match: "Details" at the result; SCR-game is reached from both.
- `product/features.md`: "Clash and tournament history of the team" is built as far as tournaments go.
- `product/assumptions.md`: A-498 to A-501.
- The point "history" on SCR-about says that each tournament game can be looked at in detail (SET-031).

## Regression guards

- SCOUT-054: which games count, and how fast the part opens, SHALL CONTINUE TO be as before (SCOUT-054.S2, S4; tests: `tests/logic/tournament.test.ts`, `tests/app/tournament.spec.ts`).
- GAME-001: a game opened from a list of last games SHALL CONTINUE TO have its tab, its name and "Older" and "Newer" (test: `tests/app/game.spec.ts`).
- MATCH-009 to MATCH-011: looking for games at Riot SHALL CONTINUE TO cost one request for each game at most (test: `tests/logic/results.test.ts`).

## Impact

- `src/core/tournament.ts`, `src/data/tournament.ts`, `src/main/tournament.ts`, `src/main/resultLoad.ts`, `src/ui/tournament/`, `src/ui/matches/`, texts.
- No change of a table.

## Risks

- None known. A stand-in who is not entered in the team has no name of ours; their champion is there all the same.

## History

- 2027-01-02 opened and approved: on the list of the boss, who wants the work to go on
- 2027-01-02 verified
