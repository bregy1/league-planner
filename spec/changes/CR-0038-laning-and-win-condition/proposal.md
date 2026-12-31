# CR-0038 Laning and win condition

- **Type:** change · **Status:** draft · **Opened:** 2026-12-31
- **Intent:** Face-off says how the lanes go, where the jungler plays, and how the game is won or lost.

## Why

The boss, 2026-12-31: "Instead of 'lanes and strength' we have 'laning' and then we have a new tab 'win condition'. The laning compares matchups and win rates and tries to apply the volatile label, it gives as much info as possible, mostly also for jungle and mid to know where to go for. … For win condition: for literally winning the match. Or technically, things we cannot let happen or we lose."

Preview: `design/mockups/laning.html`. The boss on it: "The laning box looks good", with the texts written for diamond and above.

## What changes

1. The part "Lanes and strengths" of SCR-facts becomes "Laning": jungle gameplan, jungle matchup, a table of the lanes, and the answers for the chosen lane. The champions of the ten can be swapped to try something.
2. A new part "Win condition": how we win, how we lose, drakes, what lane wins are worth, who can 1v9, tempo and Baron. What each team brings moves here.
3. Every statement says where it comes from: our data, public win rates, a label, or guides.
4. What was worked out is kept on the PC, with "Refresh" and the time. Whether the other team is still being loaded stands in its box.

5. A simple map of the Rift shows who wins which lane, with the percentages of both sides (the boss, 2026-12-31: "draw like a very basic League Rift, just the lanes, and show the percentage for both sides").
6. Players in texts have the symbol of their lane and lead to their profile.

## What the statements rest on

Tested on 4,016 stored matches, learned on one half and checked on the other (`notes/2026-12-31-laning-tested.md`).

| Statement | How it is worked out | Checked |
|---|---|---|
| Lane won hard, in percent | For each champion and role: how often it won the lane clearly minus how often it lost it (Riot's own mark for 20% more gold and experience), pulled to the average of the role with 100 games. The two champions of a lane together, for bot both champions of a side | Of a promised difference 0.96 (top), 1.26 (jungle), 1.01 (mid) and 0.89 (bot) come true, each ± 0.3 |
| Prio until 10 | Minions ahead of the lane opponent at 10 minutes for each champion and role, pulled to the average with 20 games | 1.02, 1.04 and 0.96 come true. The side named is right in 69% (from 5 minions), 72% (8) and 78% (12) |
| One lane more won hard | counted | 69% of the matches won, two more 86%, three more 94% |
| Drakes | counted | 0 to soul: 5, 24, 56, 71, 88% |
| First drake | lanes of bot, jungle and mid by weight | right in 57 to 61% |
| Volatile, scaling, gank setup, Baron damage | labels (CR-0031) | not provable with these matches, so always marked as a label |

## Out of scope

- "Has to be 2k ahead at 15": needs a public number for gold at 15 minutes for each pairing, which only metabot.gg has. It waits for ADR-0011. Until then the column is not there.
- "Win before 25 minutes" as a forecast, a safe kill, who gets Baron: the matches do not show it.

## Affected

- **IDs:** ADDED SCOUT-042 to SCOUT-047 · MODIFIED SCOUT-028 · REMOVED SCOUT-027
- **Screens:** SCR-facts

## Regression guards

- SCOUT-034: without the results of the players the page SHALL CONTINUE TO work, with the strength of the champions alone.
- SCOUT-026: the plan on SCR-match SHALL CONTINUE TO follow from the ten picks.
- NFR-PERF-001: Face-off SHALL CONTINUE TO open within 200 ms.

## Impact

`src/data/schema.ts` (minions at 10 minutes and the mark of Riot for each player of a match), the step that already reads every stored match for the damage, new `src/core/laning.ts` and `src/core/winCondition.ts`, `src/core/analysis.ts`, `src/main/comparison.ts`, `src/ui/analysis`, `src/ui/pages/Facts.tsx`, both languages.

## Risks

- A new PC has no stored matches, so the lanes say "too few games" until the shared database is there.
- The numbers mix the patches of the season; a champion that was changed a lot follows slowly.

## Other spec updates

- `design/screens.md`: SCR-facts. `product/assumptions.md`: A-166 to A-168.

## History

- 2026-12-31 opened, waits for the boss's look at "Win condition"
