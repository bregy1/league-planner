# CR-0097 LP gained in a game

- **Type:** change · **Status:** verified · **Opened:** 2027-01-02
- **Intent:** The list of games on a profile shows how many LP each game brought, in place of vision per minute.

## Why

The boss, 2027-01-02: "Instead of vision/minute score I like LP gained score on the profile". And: "LP gains is actually in League of Graphs visible".

**Where the number comes from.** Riot names only the rank of today, never what a game brought. Sites that show it look at the rank often and work it out. League of Graphs blocks programs, so the app cannot take it from there. OP.GG's interface has a history, but only about one value a day for the last one or two weeks (looked at on 2027-01-02 with three professional players), which fits no single game. So the app looks at the rank itself, from now on. Games from before stay without a number.

## Scope

ADDED STAT-045 and ACC-019, MODIFIED STAT-005, STAT-022 and SET-018.

## Other spec updates

- `product/assumptions.md`: A-407 to A-411.
- `design/screens.md`: SCR-overview names LP in the list of games.

## Regression guards

- ACC-007, STAT-033: the rank of today and the highest and last one of a season SHALL CONTINUE TO be kept as they are.
- STAT-022: the list on SCR-champion SHALL CONTINUE TO show vision per minute.
- STAT-034: normal, ARAM and Arena games SHALL CONTINUE TO be in no number.
- ACC-008: new games SHALL CONTINUE TO be looked for every two hours and not more often.

## Impact

- One new table for the looks at the rank; it only grows when a rank has changed. No other table changes, and nothing in the shared database.
- `src/core/lp.ts` (new), `src/data/ranks.ts`, `src/main/rankLook.ts` (new), `service.ts`, `GameList.tsx`, texts, the topic "One game" of the maths.

## Risks

- While the app is closed nobody looks. Then several games lie between two looks and share one number (STAT-045.S3).

## History

- 2027-01-02 opened and approved: the boss asked for it, and was told before that it can only count from now on
- 2027-01-02 verified
