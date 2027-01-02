# CR-0103 Who won which lane, at the first look

- **Type:** change · **Status:** verified · **Opened:** 2027-01-02
- **Intent:** SCR-game says at the first look who won, by how much, and in which lane.

## Why

The boss, 2027-01-02: "ideally we directly and clearly see total gold vs total gold and total kills vs total kills, and I think even a small graphic, like in the draft. The Rift map with the lanes, and shown what lane was super ahead at 15 minutes." Also: "Per gold, Turrets, Taken we don't need", gold as in the League client, "a small progress bar with the number on it", rows that "need to be visually more distinguishable", "make it also there clear if it is a win or a loss looking from the player itself", and "would be nice to see all champs and a small overview on the left side".

## Scope

- MODIFIED GAME-001 (CR-0100), GAME-002 (CR-0099), GAME-006 (CR-0096).
- ADDED GAME-007, GAME-008, GAME-009.

## Out of scope

- Turrets, dragons and barons of both teams: not asked for, and the times of them are not stored yet.
- The lanes at another minute than 15: "Over time" has every minute.

## Other spec updates

- `product/assumptions.md`: A-431 to A-435.
- `design/screens.md`: SCR-game with the column at the left and the box above the table.
- The docs in the app: the lanes at 15 minutes in the topic "One game".

## Regression guards

- GAME-003: "One value" SHALL CONTINUE TO offer damage per gold, damage to turrets and damage taken.
- GAME-005: "Over time" SHALL CONTINUE TO show the same minutes.
- SCOUT-042: the map in the draft SHALL CONTINUE TO look and work as before, because both use the same drawing.

## Impact

- New: `src/core/lanesOfGame.ts`, `src/ui/game/{Summary,Lineup}.tsx`, `src/ui/game/useMinutes.ts`, `src/ui/lanes/Rift.tsx`. Changed: `src/ui/game/{TeamsTable,OverTime}.tsx`, `game.css`, `src/ui/pages/GamePage.tsx`, `src/ui/lanes/LaneMap.tsx`, `src/core/maths.ts`, texts in both languages.

## History

- 2027-01-02 opened and approved: the boss asked for it
- 2027-01-02 verified
