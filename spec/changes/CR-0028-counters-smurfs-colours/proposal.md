# CR-0028 Which results count, smurfs by win rate, win rates in colour

- **Type:** change · **Status:** verified · **Opened:** 2026-12-31
- **Intent:** What the boss noted after trying the counter details and the Overview: numbers say at a glance whose results they are, how many matches are behind them and how good they are.

## Why

The boss, 2026-12-31:

- "The amount of matches is actually really interesting. Like on the available blind pick section, if we have the data of course."
- "We should add 'show only own results' as an option. It sticks on the top right, but also appears below the champ name as label … in a glowing, slight opacity box, rounded and I guess some sort of orange … just in case the top right was forgotten to choose."
- "The smurf account I like to see in the team overview as well!" and "a winrate bigger than 65% indicates also a smurf, but only like 20 games or more actually. Winrate above 80% and 20+ games is 100% smurf."
- "The winrate column visual kinda sucks. What if we just colorise the winrate percentage … in a color grade between being super red or super green! Use background and color for that."

## What changes

1. SCR-counter: a choice of three (all players, own results included, only my results) in place of the tick, and the chosen one as a label below the name of the enemy.
2. SCR-counter: the number of public matches behind each matchup. SCR-facts: the games of the player beside each champion, and the public games behind its blind pick.
3. A smurf account is also seen by its win rate. In the Overview a player who has a smurf account beside a main account gets a quieter label.
4. Win rates in tables are coloured from red to green, and the bar beside them goes.

## Affected

- **IDs:** ADDED STAT-026 · MODIFIED CNTR-005, CNTR-013, ACC-015, SCOUT-029, SCOUT-036
- **Screens:** SCR-counter, SCR-overview, SCR-statistics, SCR-champion, SCR-pool, SCR-facts, SCR-teams, sidebar of the area Solo

## Regression guards

- CNTR-004: the numbers with own results included SHALL CONTINUE TO be the same.
- CNTR-006.S5: the page SHALL CONTINUE TO stay as it was left, with the chosen results.
- CNTR-009, CNTR-010: marks and notes SHALL CONTINUE TO be shown and stored in every choice.
- SCOUT-036.S3: the label SHALL CONTINUE TO change no number and no advice.
- STAT-011, POOL-001: sorting by win rate SHALL CONTINUE TO go by the number.
- NFR-ACC-001: text SHALL CONTINUE TO have a contrast of 4.5 : 1, and colour never says something alone.
- NFR-PERF-001: the pages SHALL CONTINUE TO open in 200 ms.

## Risks

- A main account on a good run of 20 games can get "smurf account?". The question mark and the reason on hover say how sure it is. In the stored games no account is above 65% in solo games today.
- "Only my results" often has very few games. They are pulled towards the own average, and a champion never played into the enemy gets no number.

## Other spec updates

- `design/direction.md`, rule 6: win rates in tables are green and red like the results of matches.
- `design/tokens.md`: the two ends of the colour scale, and the label of the chosen results.
- `design/screens.md`: SCR-counter (states "all players" and "only my results"), SCR-overview, SCR-teams, SCR-facts.
- `product/glossary.md`: smurf account, also seen by its win rate.
- `product/assumptions.md`: A-147 to A-150.

## History

- 2026-12-31 opened; the request of the boss is the approval
- 2026-12-31 verified
