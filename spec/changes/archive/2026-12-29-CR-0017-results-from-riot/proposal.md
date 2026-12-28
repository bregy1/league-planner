# CR-0017 Results of league games from Riot

- **Type:** baseline · **Status:** closed · **Opened:** 2026-12-28
- **Intent:** The games of a match in the league fill in their results and picks by themselves.

## Why

The boss, 2026-12-28: "Yeah if tournament code possible of course add it, it would then automatically get the results." The test with their own key on the same day showed that Riot lists these games and delivers them with ten players.

## Affected

- **IDs:** IN SCOPE MATCH-009 to MATCH-012
- **Screens:** SCR-match
- **Decisions:** none new; the same source as before (ADR-0003)

## Data the boss has already

- Matches keep everything. Those of the past are looked for once, so empty games of old matches are filled too.

## Regression guards

- MATCH-003, MATCH-005: results and drafts entered by hand SHALL CONTINUE TO be stored as entered, also while a look is running. (MATCH-003.S2, MATCH-005.S1)
- SCOUT-010, A-02: tournament games SHALL CONTINUE TO stay out of all numbers of players.
- ACC-011: the limits of Riot SHALL CONTINUE TO be kept.

## Impact

- New: `src/core/results.ts`, `src/main/resultLoad.ts`, `src/ui/matches/FromRiot.tsx`, an update of the data file. Changed: the store of the matches, the Riot client, the page of a match, the stand-in for Riot. Found by the tags MATCH-002 to MATCH-005.

## Risks

- How bans and roles stand in a real tournament game is not verified. If they are missing, the result and the picks still come.

## History

- 2026-12-28 opened and approved: ordered by the boss on condition that the test works, which it did
- 2026-12-29 verified
- 2026-12-29 closed (spec v10.1)
