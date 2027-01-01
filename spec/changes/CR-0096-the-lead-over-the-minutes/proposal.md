# CR-0096 The lead over the minutes

- **Type:** baseline · **Status:** verified · **Opened:** 2027-01-01
- **Intent:** An opened game shows how the lead in gold, experience or CS moved over its minutes.

## Why

The boss, 2026-12-30: "game graphs, like gold earned or whatever … basically like in the league client, a big graph, with selectable sections". The bars of CR-0095 show the end of a game; this shows the way there.

## Scope

GAME-005 and GAME-006, and SET-018: the docs explain the lead. The minutes of the games of this season are stored already; for others one request on a click.

## Other spec updates

- `design/screens.md`: SCR-game gets a third view.
- `product/assumptions.md`: A-398 to A-400.

## Regression guards

- ACC-014: the gold at 15 minutes SHALL CONTINUE TO be loaded by itself for the games of this season only.
- STAT-002: a game that does not count SHALL CONTINUE TO change no number, also when its minutes were loaded.
- GAME-002, GAME-003: the table and the bars SHALL CONTINUE TO be as they are.

## Risks

- Loaded minutes go into the shared database with the match, as those of this season do. About 2 KB for each game (measured in 893 stored ones), and only for games that are shared anyway.

## History

- 2027-01-01 opened and approved: second part of the game graphs on the roadmap, and the boss said to go on with the next features
- 2027-01-02 verified
