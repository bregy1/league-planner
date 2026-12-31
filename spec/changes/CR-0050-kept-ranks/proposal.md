# CR-0050 Ranks outlive the season

- **Type:** change · **Status:** verified · **Opened:** 2026-12-31
- **Intent:** The app keeps the highest and the last rank it has seen in every season, and uses the last one while a new season has none yet.

## Why

The season ends on 6 January 2027. Today every fetched rank replaces the one before, so the ranks of this season would be gone after the first update of the next one. Most players have no rank in the first days, so the highest rank, the main account and the smurf labels would vanish a week before the match in January. The boss, 2026-12-31: "Profile of player should also have the 'highest rank this season' and also ranks of preseason … fill it in smartly."

## What changes

1. For every account, rank queue and season the highest and the last rank seen are kept, with their days.
2. The profile shows the peak of this season and the end of the seasons before, as far as the app has seen them.
3. While an account has no rank in the new season, its last one counts for the highest rank, the main account and the smurf label, and is shown with its year.

## Out of scope

- Ranks from before the app was there: only OP.GG has them, and that is a decision of the boss (CR-0044)

## Affected

- **IDs:** ADDED STAT-033. Used by STAT-024, ACC-015, SCOUT-036 without a change of their text
- **Screens:** SCR-overview, SCR-profile, SCR-teams, sidebar

## Regression guards

- STAT-024: the highest rank SHALL CONTINUE TO follow the accounts and the queue.
- ACC-015, SCOUT-036: with a rank in the current season the labels SHALL CONTINUE TO follow that one.

## Impact

`src/sources/riot.ts` (wins and losses of a rank), `src/data/schema.ts` with a migration that takes over the ranks stored today, `src/data/store.ts`, `src/core`, profile, team cards, texts in both languages.

## Risks

- The patch of the new season comes before the ranks are reset, and Riot does not say when it resets. The number of games of a rank tells: when it falls, a new season has begun.

## Other spec updates

- `design/screens.md`: SCR-overview. `product/features.md`: STAT.

## History

- 2026-12-31 opened and approved: found while checking what happens on 7 January; the boss asked for the peak and the past ranks the same day. It has to be in the app before the season ends
- 2026-12-31 verified
