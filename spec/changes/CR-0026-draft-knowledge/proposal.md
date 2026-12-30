# CR-0026 The draft knows its phases

- **Type:** change · **Status:** draft · **Opened:** 2026-12-31
- **Intent:** The advice for bans follows how a draft really goes: first the strong champions of the patch and single players, later what would hurt our blind pick or the whole team.

## Why

The boss, 2026-12-30: "usually initial bans are op picks, depending on patch (so would be good to list those), other bans are target bans usually, or in some cases bans for our first picks. … the 4th and 5th bans are something for our blind pick, or in some scenarios something which counters the whole team! So in recommendations for bans that should steer out. … On blue side, the blind pick should be clear, on red side we decide for one, which is selectable! So what lane is blind picked." Research: `notes/2026-12-30-draft-knowledge.md`.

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
- "Jungle and ADC are picked first" is a rule of the boss without numbers from elsewhere. It orders the advice and changes no value.

## Open points

- None that blocks. The limits (how many strong champions, from which win rate on) are set while building and named as assumptions.

## Other spec updates

- `design/screens.md`: SCR-match. `product/glossary.md`: target ban. `product/assumptions.md`.

## History

- 2026-12-31 written down from the message of the boss; the boss has not seen it yet
