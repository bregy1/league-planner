# CR-0044 Peak and past ranks on every profile

- **Type:** change · **Status:** verified · **Opened:** 2026-12-31
- **Intent:** A profile says how high a player was: the peak of this season and the ranks of earlier ones.

## Why

The boss, 2026-12-31: "Profile of player should also have the 'highest rank this season' and also ranks of preseason, like League of Graphs, fill it in smartly."

Preview: `design/mockups/profile.html`. Level and games played are CR-0041.

## Decision

Riot gives no past ranks. OP.GG's official interface has them (tried once with a public account: peak of the season with its date, and the end of every season since 2013). Asking for them sends the Riot ID of each shown player to OP.GG. The constitution keeps personal data on the PC, so this was the boss's decision. The boss said yes on 2026-12-31, for every player whose profile is opened, enemies too.

## Affected

- **IDs:** ADDED STAT-030
- **Screens:** SCR-overview, the profile of other players

## Regression guards

- STAT-024: the highest rank SHALL CONTINUE TO follow the accounts and the queue.
- CNTR-012: without a source the page SHALL CONTINUE TO work and say which numbers are missing.

## Impact

`src/sources/opgg.ts` (one more question and a parser for its answer), a table for past ranks (migration), `src/ui/pages/Overview.tsx`, both languages.

## Risks

- OP.GG's answer is text in a form of its own, not JSON. A change there must lead to "not available", never to a wrong rank.

## Other spec updates

- `design/screens.md`: SCR-overview. `constitution.md`: the exception for OP.GG, if the boss says yes. `tech/decisions/ADR-0003`: one more question to OP.GG.

## History

- 2026-12-31 split off from CR-0041, waits for the decision on OP.GG
- 2026-12-31 the ranks the app sees itself are kept by CR-0050; what is left here is what OP.GG knows from before
- 2026-12-31 approved: the boss said yes to OP.GG for every opened profile
- 2027-01-01 verified
