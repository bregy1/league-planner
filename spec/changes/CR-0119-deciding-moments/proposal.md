# CR-0119 The moments that decided a game

- **Type:** change · **Status:** verified · **Opened:** 2027-01-02
- **Intent:** "Over time" names the few minutes in which a game was won or lost, and what happened in them.

## Why

The boss, 2027-01-02: "a table with most important moments where most gold swapped, or beginning of snowballing etc.", and "breakpoint fight at baron or drake, where one team got a lot after in short time". It was asked for replay files, but everything it needs is in the minutes the app has already (`notes/2027-01-02-replay-files.md`). "just keep building features" on the same day.

2,000 gold at minute 10 and at minute 35 are not the same, so the moments are ordered by what they did to the chance to win. That chance was measured first, on 894 stored games: `notes/2027-01-02-deciding-moments.md`.

## Affected

- ADDED GAME-010 to GAME-013
- MODIFIED GAME-006: minutes that were stored before this have no objectives and mostly no kills, so they are asked for once more.
- MODIFIED ASK-010: an AI gets the same moments as the page, in place of the three biggest swings of gold.
- MODIFIED SET-018: the topic "Deciding moments" in Maths.

## Other spec updates

- `design/screens.md`, SCR-game, "Over time": numbered marks on the line; below the graph the box "The moments that decided it", then the table of every fifth minute.
- `product/game.md`, "Out of scope": marks for kills, towers and dragons on the graph are not out of scope any more, as far as GAME-010 has them.
- `product/features.md`: the row of REVW, and LOOK is built.
- `product/assumptions.md`: A-493 to A-497.

## Regression guards

- GAME-005: the line, its highest leads and the table SHALL CONTINUE TO be there for gold, XP and CS, teams and lane (GAME-005.S1 to S5; test: `tests/app/game.spec.ts`).
- GAME-006: a game with its minutes SHALL CONTINUE TO be shown at once and without Riot (GAME-006.S2).
- ACC-014, STAT-044: gold at 15 minutes and the kills for Strengths SHALL CONTINUE TO come from the same one request (tests: `tests/logic/gold.test.ts`, `tests/logic/strengthsPage.test.ts`).
- TEAM-013: a copy of somebody with an older app SHALL CONTINUE TO be read (TEAM-013.S4; test: `tests/logic/shareMatches.test.ts`).

## Impact

- New: `src/core/moments.ts`, `src/ui/game/Moments.tsx`, texts `{en,de}.moments.json`, `notes/2027-01-02-deciding-moments.md`.
- Changed: `src/core/match.ts` and `src/sources/riot.ts` (objectives of a course), `src/core/minutes.ts`, `src/data/games.ts`, `src/data/shared/forms.ts`, `src/main/service.ts`, `src/core/gameFacts.ts`, `src/ui/game/OverTime.tsx`, `src/ui/game/useMinutes.ts`, `src/core/maths.ts`, `src/ui/maths/Topic.tsx`.
- No change of a table: the objectives lie in the stored course, and in the shared copy of it as a further field that an older app leaves out.

## Risks

- Riot's form of the objectives in the minutes is not documented openly and was not seen in a real answer. They are read apart from the rest, and shown only where their number is the one Riot gives for the whole game (GAME-012.S3).
- The chance to win knows only gold and the minute, and comes from the games of the boss and the team. The page and the docs say so.

## History

- 2027-01-02 opened and approved: the boss asked for the table, and wants the work to go on
- 2027-01-02 verified
