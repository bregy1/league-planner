# CR-0035 Players in at most five tabs

- **Type:** change · **Status:** verified · **Opened:** 2026-12-31
- **Intent:** A player always opens in a tab, and there are never more than five.

## Why

The boss, 2026-12-31: "We open certain sub sites always in new tab, we have a maximum of 5 tabs, so we don't want this browser mess. When a 6th tab gets open, last opened, most detailed tab closes. … The overview tab itself stays open."

## What changes

1. A click on a player opens a tab and shows it. "Keep open in a tab" is not needed any more.
2. The page itself is the first tab and always stays. Beside it there are at most four players; one more takes the place of the one that was opened last, and the row says who went.
3. "Back" on a player leads to the page, and the tab stays. The X closes it.

## Affected

- **IDs:** MODIFIED SCOUT-023, SCOUT-037
- **Screens:** SCR-player, SCR-profile

## Regression guards

- SCOUT-023.S7, S8: one of us SHALL CONTINUE TO have one tab against every enemy, and a profile one of its own beside it.
- SCOUT-037.S3: "Back" from a champion SHALL CONTINUE TO lead to the profile inside its tab.

## Impact

`src/ui/comparison/openPlayers.ts`, `src/ui/comparison/Tabs.tsx`, `src/ui/pages/Player.tsx`, `src/ui/pages/Profile.tsx`, `src/ui/teams.ts`, both languages, and the app tests that open a player.

## Other spec updates

- `design/screens.md`: SCR-player and SCR-profile without a state of their own for a tab.
- `product/assumptions.md`: A-165.

## History

- 2026-12-31 opened and approved: the boss described exactly this
- 2026-12-31 verified
