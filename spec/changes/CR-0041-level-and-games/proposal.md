# CR-0041 Level and games played on every profile

- **Type:** change · **Status:** verified · **Opened:** 2026-12-31
- **Intent:** A profile says how experienced a player is: their level and how much they play.

## Why

The boss, 2026-12-31: "For any player profile, player level is missing! And I like the League of Graphs overview of 'how many games played' with selectable queues like soloq or flex." And: "Profile of player should also have the 'highest rank this season' and also ranks of preseason, like League of Graphs, fill it in smartly."

Preview: `design/mockups/profile.html`.

## What changes

1. The level stands beside the name and at every account.
2. A box "Games played": won and lost games for each week or month, for all queues or one, with hours, games per day and the longest streaks.

The peak of this season and the ranks of earlier seasons are CR-0044, because they need a decision first.

## Affected

- **IDs:** ADDED STAT-028, STAT-029
- **Screens:** SCR-overview, the profile of other players

## Regression guards

- STAT-024: the highest rank SHALL CONTINUE TO follow the accounts and the queue.
- NFR-PERF-001: a profile with 5,000 matches SHALL CONTINUE TO open within 200 ms.

## Impact

`src/core` (games by week and month), `src/ui/pages/Overview.tsx`, both languages.

## Risks

- The level is that of the newest stored game. Without games it is not known.

## Other spec updates

- `design/screens.md`: SCR-overview. `product/assumptions.md`.

## History

- 2026-12-31 opened, waits for the boss's look at the preview and the decision on OP.GG
- 2026-12-31 approved: the boss described it and said "just keep on working, also with next steps" (2026-12-31); they look at it in the running app
- 2026-12-31 peak and past ranks moved to CR-0044
- 2026-12-31 verified
