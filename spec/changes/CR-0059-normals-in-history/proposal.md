# CR-0059 Normals, ARAM and Arena in the match history

- **Type:** change · **Status:** verified · **Opened:** 2026-12-31
- **Intent:** The match history of a profile can also show the games that count for nothing.

## Why

The boss, 2026-12-31: "In the match history I like the option to 'show normals' or similar, which shows normals, arena and arams if loaded, or offers to load it I guess. With hints that it might take a while!" And earlier: "Per default these are not counted into statistics."

## Regression guards

- STAT-002: no number of any page SHALL change because such games are stored.
- ACC-009: ranked and tournament games SHALL CONTINUE TO be loaded first, newest first.
- REAL-001 to REAL-004: the reality check SHALL CONTINUE TO show the same hours as before.

## Impact

`src/main/sync.ts` and the lists of match IDs, `src/data` (a list of IDs for each kind of game; migration 0024), `src/core/match.ts` (queues, Arena has places and no lanes), `src/ui/pages/Overview.tsx` with its list, both languages.

## Risks

- Riot allows 100 questions in two minutes with a development key: 100 games take about two and a half minutes, 1,000 about 25.

## Other spec updates

- `product/overview-and-graphs.md`: "Out of scope" no longer names these games for the match history.
- `design/screens.md`: SCR-overview, SCR-profile.

## History

- 2026-12-31 opened and approved: asked for by the boss in the feedback after trying the app
- 2027-01-01 verified
