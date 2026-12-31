# CR-0038 Lanes and win condition in the draft

- **Type:** change · **Status:** verified · **Opened:** 2026-12-31
- **Intent:** The draft shows live who wins which lane, and with all ten picked how the game is won or lost.

## Why

The boss, 2026-12-31: "Instead of 'lanes and strength' we have 'laning' and then we have a new tab 'win condition'. The laning compares matchups and win rates and tries to apply the volatile label, it gives as much info as possible, mostly also for jungle and mid to know where to go for. … For win condition: for literally winning the match. Or technically, things we cannot let happen or we lose."

After the first preview, the same day: "The laning category is nice, but I think it would belong to the actual match? So it needs 10 champs picked to actually work out. … Also win condition belongs there. So we need to keep things small and easy, with best info for it. The who wins which lane should be a live view visible on drafter. As a help! Win condition is something which can be seen once all champs are picked, like fast and best infos needed for the match."

Preview: `design/mockups/live-match.html`.

## What changes

1. In the draft on SCR-match a small map of the Rift shows who wins which lane, with the percentages of both sides. It fills in with every pick; a lane says "waiting" until both sides of it are there.
2. A row of the advice says how the lane would go with this pick.
3. With all ten picked, the page shows, with the plan of today (SCOUT-026) as the headline when there is a clear one: how we win, how we lose, the jungle gameplan, first drake, and whether to close early. Short enough for the loading screen.
4. Players in texts have the symbol of their lane and lead to their profile.
5. SCR-facts stays as it is. That "Lanes and strengths" goes there is part of CR-0039, which waits for the boss.
6. Tables such as what a drake or a won lane is worth go into "How it is calculated" in the Library, not here.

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

- **IDs:** ADDED SCOUT-042 to SCOUT-044, SCOUT-047 · MODIFIED SCOUT-026
- **Screens:** SCR-match, SCR-facts (names in texts)

## Regression guards

- DRAFT-009, DRAFT-012: entering a draft and the advice SHALL CONTINUE TO work as they do, with the map beside them.
- SCOUT-034: without the results of the players the page SHALL CONTINUE TO work, with the strength of the champions alone.
- NFR-PERF-001: a pick SHALL CONTINUE TO show within 200 ms.

## Impact

`src/data/schema.ts` (minions at 10 minutes and the mark of Riot for each player of a match), the step that already reads every stored match for the damage, new `src/core/laning.ts` and `src/core/winCondition.ts`, `src/core/plan.ts`, `src/main/draft.ts`, `src/ui/matches`, both languages.

## Risks

- A new PC has no stored matches, so the lanes say "too few games" until the shared database is there.
- The numbers mix the patches of the season; a champion that was changed a lot follows slowly.

## Other spec updates

- `design/screens.md`: SCR-match, SCR-facts. `product/assumptions.md`: A-183 to A-187 (A-183: the list for "Snowball" is a proposal, tested once).

## History

- 2026-12-31 opened for SCR-facts; moved to the draft after the boss saw the preview. Waits for the look at the new one
- 2026-12-31 approved without the change of SCR-facts: the boss described it and said "just keep on working, also with next steps"; they look at it in the running app
- 2026-12-31 verified
