# CR-0042 Blind pick lookup

- **Type:** change · **Status:** verified · **Opened:** 2026-12-31
- **Intent:** One look says what I pick blind in my lane, with the enemy picks that are already in.

## Why

The boss, 2026-12-31: "I want to also integrate a small lookup for blind picks, or more like a presented recommendation. We can, if we want, add one or more picks from the enemy team, like jungle (default) or bottom. … It shows the best blind picks in the pool for the main lane (changeable) and enlarges with official counters. It shall be marked and well seen if a champ is a good blind pick against stuff, and if the player can actually play it in the official list."

Preview: `design/mockups/blind-pick.html`.

## What changes

A page "Blind pick" beside "Counter pick": my lane, up to four enemy picks of other lanes, one recommendation with its parts, my pool as a table, and a second tab with every champion of the lane, where those of my pool are marked.

## How the number is made

Win rate when the opponent answers with the best of seven champions (SCOUT-035) + my own results on the champion, pulled to my average as everywhere + the matchup into each enemy pick, as the draft counts it (ADR-0010). The verdict (below 35% countered: blind; from 65% on: wait) decides the order before the number does, because a pick that gets countered is no blind pick, however strong it is.

ADR-0010 says that blind picks give no points in the advice of the draft. That stays: only this page, whose question is the blind pick, uses the number.

## Affected

- **IDs:** ADDED CNTR-017
- **Screens:** new SCR-blind, the sidebar

## Regression guards

- CNTR-015: the table of blind picks on SCR-pool and SCR-counter SHALL CONTINUE TO show the same chances.
- DRAFT-012: the advice in the draft SHALL CONTINUE TO work without points for blind picks.

## Impact

`src/core/blind.ts`, `src/core/counters.ts`, a new page in `src/ui/pages`, `src/ui/Shell.tsx`, both languages.

## Risks

- Only champions with 10,000 public games or more have a chance to be countered; for the others the page says "too few games".

## Other spec updates

- `design/screens.md`: SCR-blind with its states. `product/journeys.md`: none.

## Later

The page stays when the live game of the Solo section is built. Its recommendation then also stands in the preview of the live game (boss, 2026-12-31, `notes/2026-12-31-live-game-solo.md`). So the calculation belongs in the core, apart from the page.

## History

- 2026-12-31 opened, waits for the boss's look at the preview
- 2026-12-31 approved: the boss described it and said "just keep on working, also with next steps" (2026-12-31); they look at it in the running app
- 2026-12-31 verified
