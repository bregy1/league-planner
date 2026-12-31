# CR-0052 Synergies in the draft

- **Type:** baseline · **Status:** verified · **Opened:** 2026-12-31
- **Intent:** The advice in the draft counts how well a pick goes with our other picks, and says what would fit for them.

## Why

The boss, 2026-12-31: "And then we like the synergies to be used in matches, so in a match for recommendations as well! And also for enemies, for synergies they might pick." And: "if we picked almost no cc in our team, our 5th pick is also recommended to be 'leona support' since it has tons of cc we lack."

What the numbers can say: `notes/2026-12-31-synergies-tested.md`.

## Scope

SYN-010, SYN-011.

## Out of scope

- Loading more champions, such as the main champions of the next enemy team: ADR-0003 allows only our own, the boss has to decide
- Chances of the enemy that change with what fits (SYN-011.S2)

## Regression guards

- DRAFT-012, DRAFT-013: a champion SHALL CONTINUE TO be named only when it is ahead by 2.5 points without the synergies.
- DRAFT-015: the chances of their champions SHALL CONTINUE TO be the same.
- DRAFT-009: every step of a draft SHALL CONTINUE TO follow within 200 ms.
- The page "How it is calculated" SHALL CONTINUE TO say what the app does: the topic "Pick advice" gets the new part.

## Risks

- Few pairs are loaded, so many parts come from the labels only. The row says so, and a part is never worth more than 1 point.
- More words in a row that is already full. A reason is only shown when it changes something.

## Other spec updates

- `design/screens.md`: SCR-match, SCR-maths.

## History

- 2026-12-31 opened and approved: the boss asked for it in these words; SYN-010.S5 was made precise, S6 and SYN-011.S3, S4 were added for pairs that are not loaded
- 2026-12-31 verified
