# CR-0041 Level, games played and past ranks on every profile

- **Type:** change · **Status:** draft · **Opened:** 2026-12-31
- **Intent:** A profile says how experienced a player is: level, how much they play, how high they were.

## Why

The boss, 2026-12-31: "For any player profile, player level is missing! And I like the League of Graphs overview of 'how many games played' with selectable queues like soloq or flex." And: "Profile of player should also have the 'highest rank this season' and also ranks of preseason, like League of Graphs, fill it in smartly."

Preview: `design/mockups/profile.html`.

## What changes

1. The level stands beside the name and at every account.
2. A box "Games played": won and lost games for each week or month, for all queues or one, with hours, games per day and the longest streaks.
3. In the head: the peak of this season, and the ranks of earlier seasons with their peaks.

## Decision needed first

Riot gives no past ranks. OP.GG's official interface has them (tried once with a public account: peak of the season with its date, and the end of every season since 2013). Asking for them sends the Riot ID of each shown player to OP.GG. The constitution keeps personal data on the PC, so this is the boss's decision; without a yes, part 3 shows only the peak the app has seen itself.

## Affected

- **IDs:** ADDED STAT-028 to STAT-030
- **Screens:** SCR-overview, the profile of other players

## Regression guards

- STAT-024: the highest rank SHALL CONTINUE TO follow the accounts and the queue.
- NFR-PERF-001: a profile with 5,000 matches SHALL CONTINUE TO open within 200 ms.
- CNTR-012: without a source the page SHALL CONTINUE TO work and say which numbers are missing.

## Impact

`src/sources/opgg.ts` (one more question and a parser for its answer), a table for past ranks (migration), `src/core` (games by week), `src/ui/pages/Overview.tsx`, both languages.

## Risks

- OP.GG's answer is text in a form of its own, not JSON. A change there must lead to "not available", never to a wrong rank.
- The level is that of the newest stored game. Without games it is not known.

## Other spec updates

- `design/screens.md`: SCR-overview. `constitution.md`: the exception for OP.GG, if the boss says yes. `tech/decisions/ADR-0003`: one more question to OP.GG.

## History

- 2026-12-31 opened, waits for the boss's look at the preview and the decision on OP.GG
