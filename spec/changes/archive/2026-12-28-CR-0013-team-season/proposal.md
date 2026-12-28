# CR-0013 The whole season of a team on request

- **Type:** change · **Status:** closed · **Opened:** 2026-12-28
- **Intent:** One click loads every ranked game of the season for a team, after its newest 100 games have come by themselves.

## Why

The boss, trying the first real team on 2026-12-28: "only around 96 matches get loaded per account. Also with me, i really think we want to have all statistics from the season." A little later: "100 matches is fine for the second, But it should allow to press 'load all' after that too! So we have starting data but can still load everything at some point."

## Affected

- **IDs:** ADDED SCOUT-022
- **Screens:** SCR-teams: button "Load all" for the own and for an enemy team, and which games are loaded

## Out of scope

- Choosing another season on the team pages (roadmap, season choice).
- The gold at 15 minutes for others; it would double the requests.

## Regression guards

- SCOUT-006.S1, S2, S4: the own update SHALL CONTINUE TO come first, rank and mastery before the first match, and without a click only the newest 100 matches of a player SHALL be loaded. (test: `tests/logic/teamLoad.test.ts`)
- SCOUT-006.S5, S6: no match SHALL be asked for twice, also after a restart. (test: `tests/logic/teamLoad.test.ts`)
- SCOUT-008.S4: a day without new games SHALL CONTINUE TO cost one request for each account. (test: `tests/logic/teamLoad.test.ts`)
- NFR-PERF-001: a click SHALL CONTINUE TO be answered within 200 ms, also with whole seasons loaded. (test: `tests/app/speed.spec.ts`)

## Impact

- **Code:** `src/core/match.ts`, `src/core/team.ts`, `src/main/roster.ts`, `src/main/teamLoad.ts`, `src/main/teamService.ts`, `src/sources/riot.ts`, `src/data/`, `src/ui/teams/`
- **Data:** two new columns: a team knows that its whole season was asked for, an account from when on its list of matches is complete.
- **Time and space, calculated:** the app uses Riot's limit for about 35 matches a minute for teams, so seven players with 800 games each take almost three hours. At 18 KB per match that is about 100 MB on the PC.

## Other spec updates

- `product/enemy-team-and-comparison.md`: the definition "Games of a player".
- `product/assumptions.md`: A-78 changed; A-92, A-93 new. `tech/decisions/ADR-0006`: size.
- `design/screens.md`, SCR-teams: the button.

## Order of closing

After CR-0011 and CR-0012.

## History

- 2026-12-28 opened: asked for by the boss
- 2026-12-28 changed: the rest of the season only after a click, on the boss's word; approved by it
- 2026-12-28 verified: built, reviewed by a second agent, five points repaired
- 2026-12-28 closed (spec v7.1)
