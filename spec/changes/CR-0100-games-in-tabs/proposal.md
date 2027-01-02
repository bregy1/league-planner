# CR-0100 Each game in a tab of its own

- **Type:** change · **Status:** verified · **Opened:** 2027-01-02
- **Intent:** Several games can be open beside each other.

## Why

The boss, 2027-01-02: "I actually want matches to be opened in a new tab, so I can open multiple matches". Until now a game took the place of the page with a way back (CR-0095), and only the area Team had tabs.

## Scope

MODIFIED GAME-001 (from CR-0096), SET-034 and SCOUT-023 (both from CR-0090).

## Other spec updates

- `product/assumptions.md`: A-417, A-418.
- `design/screens.md`: SCR-game stands in a tab, in both areas.

## Regression guards

- STAT-015: a champion SHALL CONTINUE TO open in the place of its page, with "Back".
- SCOUT-037.S8: a profile in a tab SHALL CONTINUE TO keep its ticks and filters.
- SET-033: the row of tabs and the head of the page SHALL CONTINUE TO stay at the top while the page scrolls.
- GAME-006: opening a game SHALL CONTINUE TO ask nothing at Riot.

## Impact

- `src/ui/comparison/Tabs.tsx` (the row is for both areas now), `openPlayers.ts`, `teams.ts`, `App.tsx`, `GameList.tsx`, `GamePage.tsx`, `Profile.tsx`.

## History

- 2027-01-02 opened and approved: the boss asked for it
- 2027-01-02 verified
