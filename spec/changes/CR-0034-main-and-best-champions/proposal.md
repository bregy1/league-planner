# CR-0034 Main champions and best champions

- **Type:** change · **Status:** verified · **Opened:** 2026-12-31
- **Intent:** The card of a player shows as many main champions as there really are, and the profile also shows with which ones the player wins most.

## Why

The boss, 2026-12-31: "The showed main champs don't need to be always 3, so basically show 3 as a minimum, but if for example there is champs a ton of games, show maybe up to 5! … It is always nice to see the most played, but highest winrate of players too! This is also sorted so that fewer matches contribute way less to the sort weight until a given threshold." And: "the most winrate is not next to it! It should just appear in the profile details somehow".

## What changes

1. A card on SCR-teams shows three champions, and a fourth and fifth when the player has many games on them.
2. SCR-profile and SCR-overview get a row "Best champions": those with the highest win rate, where few games count little for the order. It is not on the card.

## How the order was chosen

Checked with the stored matches (7 players with 100 games or more, split at three points in time): the three champions a rule puts first, and how they did afterwards, in points above the own average.

| Order by | Afterwards |
|---|---|
| Win rate alone | −2.1 |
| Win rate, from 20 games on | +2.4 |
| **Pulled to the own average, half at 50 games** | **+3.7** |
| Pulled, half at 200 games | +3.3 |
| Most played | +3.7 |

The ranges overlap (±4), so this is a sensible choice and no proof.

## Affected

- **IDs:** ADDED STAT-027 · MODIFIED SCOUT-032
- **Screens:** SCR-teams, SCR-overview, SCR-profile

## Regression guards

- STAT-011: the table of the most played champions SHALL CONTINUE TO be sorted by games at first.
- SCOUT-013: a player with hardly any games SHALL CONTINUE TO get three champions by mastery on the card.
- NFR-PERF-001: the pages SHALL CONTINUE TO open in 200 ms.

## Risks

- It is built on CR-0030, because the profile is new there.

## Other spec updates

- `design/screens.md`: SCR-overview and SCR-profile, the row "Best champions".
- `product/assumptions.md`: A-157, A-158.

## History

- 2026-12-31 opened; the request of the boss is the approval
- 2026-12-31 verified
