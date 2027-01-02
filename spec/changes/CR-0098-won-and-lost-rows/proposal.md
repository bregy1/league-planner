# CR-0098 Won and lost games at a glance

- **Type:** change · **Status:** verified · **Opened:** 2027-01-02
- **Intent:** In a list of games the whole row shows whether the game was won or lost.

## Why

The boss, 2027-01-02: "make it better visible if it is lose or win. Use some background color, in a good way".

## Scope

MODIFIED STAT-005, from its text in CR-0097.

## Other spec updates

- `product/assumptions.md`: A-413.
- `design/tokens.md`: `won` and `lost` are also the rows in a list of games.

## Regression guards

- STAT-034: games that do not count SHALL CONTINUE TO be paler than the others.
- NFR-ACC-001: every text SHALL CONTINUE TO have a contrast of at least 4.5 : 1, and a result SHALL CONTINUE TO be told by its letter as well.
- GAME-001: the row under the pointer SHALL CONTINUE TO show that it can be opened.

## Impact

- `src/ui/profile.css`, `src/ui/game/game.css`. The lists on SCR-overview, SCR-profile and SCR-champion.

## History

- 2027-01-02 opened and approved: the boss asked for it
- 2027-01-02 verified
