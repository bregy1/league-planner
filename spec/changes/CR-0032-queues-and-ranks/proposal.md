# CR-0032 Every queue that counts, with its own rank

- **Type:** change · **Status:** verified · **Opened:** 2026-12-31
- **Intent:** Ranked 5s and tournament games count like solo and flex, and the rank on a page is the one of the chosen queue.

## Why

The boss, 2026-12-29: "Solo chosen: show the solo rank. Flex chosen: the flex rank. None chosen: the highest", and add ranked 5v5 and the tournament games, "just so we have all together". Point 3 of the plan.

## What changes

1. Riot's answer already has the ranks of all queues. All of them are stored, and pages choose by their queue filter.
2. The queue filter offers "Ranked 5s" and "Tournament" as soon as there is a game of that kind.
3. Tournament games count in the numbers of the players. Before, they only filled the matches of a team (A-79).

## Affected

- **IDs:** MODIFIED STAT-002, STAT-024, ACC-007, ACC-009
- **Screens:** SCR-overview, SCR-statistics, SCR-champion, SCR-teams, SCR-facts, sidebar of the area Solo

## Regression guards

- ACC-015: the smurf label SHALL CONTINUE TO compare the level with the solo rank, and to count solo games only.
- STAT-002: remakes, normal games, Swiftplay, Clash and ARAM SHALL CONTINUE TO be left out.
- MATCH-009: tournament games SHALL CONTINUE TO fill the matches of the own team.

## Impact

`src/core/match.ts` (counted queues), `src/sources/riot.ts` (all ranks, one more list), `src/main/sync.ts`, `src/main/teamLoad.ts`, `src/core/rank.ts`, a table for the ranks (migration), the filters, both languages.

## Risks

- Ranked 5s is an experiment until 7 January 2027. The queue may go or get another number, so an unknown queue must never stop an update.
- Riot's list of ranked matches contains Ranked 5s: checked on 2026-12-31 in stored data, 35 matches of queue 710. Only the tournament games need one more list per account.
- Tournament games are few, but they are the ones that matter most for the match. In this change they weigh the same as any other game.

## Other spec updates

- `product/assumptions.md`: A-02 and A-79 change.
- `design/screens.md`: the filters and the rank on SCR-overview.

## History

- 2026-12-31 opened as a draft
- 2026-12-31 approved: the notes of the boss of 2026-12-29 ask for exactly this
- 2026-12-31 verified
