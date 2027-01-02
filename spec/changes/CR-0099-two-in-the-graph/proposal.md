# CR-0099 The highest numbers marked, and two players in the graph

- **Type:** change · **Status:** verified · **Opened:** 2027-01-02
- **Intent:** SCR-game shows at once who had the most, and how I did against my lane opponent.

## Why

The boss, 2027-01-02, after the first look at the page: "always mark the highest number for a column, so the max is seen fast"; "per default only enable myself and enemy lane opponent"; and "make it NOT move column when activating or deactivating, it is a bit weird if they just jump away".

## Scope

MODIFIED GAME-002 and GAME-003, from the living spec.

## Other spec updates

- `product/assumptions.md`: A-414 to A-416.
- `design/screens.md`: SCR-game starts "One value" with two bars.

## Regression guards

- GAME-002: a number that is not stored SHALL CONTINUE TO be "–" and is never the highest.
- GAME-003: value, form and order SHALL CONTINUE TO stay for the next game.
- GAME-004: the mark of what is usual SHALL CONTINUE TO stand on my bar.

## Impact

- `src/ui/game/TeamsTable.tsx`, `Bars.tsx`, `game.css`, texts in both languages.

## History

- 2027-01-02 opened and approved: the boss asked for it
- 2027-01-02 verified
