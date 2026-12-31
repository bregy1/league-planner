# CR-0026 The draft knows its phases

- **Type:** change · **Status:** verified · **Opened:** 2026-12-31
- **Intent:** The advice for bans follows how a draft really goes: first the strong champions of the patch and single players, later what would hurt our blind pick or the whole team.

## Why

The boss, 2026-12-30: "usually initial bans are op picks, depending on patch (so would be good to list those), other bans are target bans usually, or in some cases bans for our first picks. … the 4th and 5th bans are something for our blind pick, or in some scenarios something which counters the whole team! So in recommendations for bans that should steer out. … On blue side, the blind pick should be clear, on red side we decide for one, which is selectable! So what lane is blind picked." Research: `notes/2026-12-30-draft-knowledge.md`.

The boss, 2026-12-31: "There are tons of junglers which can be first and blind picked. So bans should not be recommended by that, except exceptionally high counter rate. ADC is same. Top, mid matter the most, and support can, depends." The public numbers say the same. Of the champions with enough games, these can be picked blind (countered in less than 35%): jungle 5 of 6, bot 6 of 8, support 5 of 9, mid 2 of 12, top 0 of 8.

## Affected

- **IDs:** ADDED DRAFT-019, DRAFT-020, DRAFT-021 · MODIFIED DRAFT-014
- **Screens:** SCR-match

## Regression guards

- DRAFT-012, DRAFT-013, DRAFT-018: the advice for picks SHALL CONTINUE TO name the same champions with the same numbers.
- DRAFT-009: entering a champion SHALL CONTINUE TO work without choosing a blind lane.
- NFR-PERF-001 SHALL CONTINUE TO hold.

## Risks

- How often a champion is banned everywhere is not stored. "Strong in this patch" rests on win rate and games only, so a champion that is feared but wins little is missing.
- "Counters the whole team" is a sum of five matchups, of which only the one of the same role is well known. It has to be tested with the stored matches first, and is left out when it says nothing.
- "Jungle and ADC are picked first" is a rule of the boss. The blind-pick numbers support it, but only 43 champions have enough games so far.
- "Exceptionally high" is taken as 65% or more, the limit from which the app says "wait" (A-139); for support 50%.

## Open points

- None that blocks. The limits (how many strong champions, from which win rate on) are set while building and named as assumptions.

## Other spec updates

- `design/screens.md`: SCR-match. `product/glossary.md`: target ban. `product/assumptions.md`.

## History

- 2026-12-31 written down from the message of the boss
- 2026-12-31 corrected by the boss: no bans to protect jungle and bot, except where the counter rate is very high
- 2026-12-31 approved: the boss described it and said "just keep on working, also with next steps" (2026-12-31); they look at it in the running app
- 2026-12-31 DRAFT-021.S2 counts points in place of picks, after a test with 3,823 matches (`notes/2026-12-31-good-against-several.md`)
- 2026-12-31 verified
