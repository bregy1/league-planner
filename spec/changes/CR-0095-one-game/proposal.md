# CR-0095 One game in detail

- **Type:** baseline · **Status:** verified · **Opened:** 2027-01-01
- **Intent:** A game in a list of games opens and shows all ten players, as a table and as bars for one value.

## Why

The boss, 2026-12-30 and 2026-12-31 (see `product/game.md`), and 2027-01-01 after the first release: "In the meantime go on with next features." The roadmap names it as the next one after the release.

## Scope

GAME-001 to GAME-004, and SET-018: the docs explain the numbers of a game. Everything comes from answers of Riot that are stored already.

## Other spec updates

- `design/screens.md`: SCR-game is new. `product/features.md`: the area GAME. `product/glossary.md`: nothing.
- `tech/sharing.md` stays as it is: a shared match holds "only the fields the app reads", and the app now reads nine more. Matches shared before keep what they have.

## Regression guards

- STAT-005, STAT-022: the list of games SHALL CONTINUE TO sort, show more and open the page of a champion.
- STAT-015.S3: "Back" from the page of a champion SHALL CONTINUE TO bring back the page as it was left.
- TEAM-004.S7: a shared match SHALL CONTINUE TO hold no name and no player ID.
- NFR-PERF-001: a page SHALL CONTINUE TO be there within 200 ms.

## Risks

- A player with an older version reads a shared match with more fields: it passes over what it does not know.
- The boss has not commented on the preview. What is easy to change afterwards: which view comes first, the list of values.

## History

- 2027-01-01 opened and approved: on the roadmap after the release, and the boss said to go on with it
- 2027-01-02 verified
