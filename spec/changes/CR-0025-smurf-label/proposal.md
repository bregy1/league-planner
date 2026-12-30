# CR-0025 Smurf label

- **Type:** change · **Status:** verified · **Opened:** 2026-12-30
- **Intent:** An account whose level is low for its rank is marked as a smurf account, on the solo pages and on the pages about teams.

## Why

The boss, 2026-12-30: "For an account it can be guessed if it is a main account! So for example everything below level 100 is surely a smurf account if it is plat or higher! … A level 200 and diamond also looks very suspicious. So make a curve, so minimum games and rank to show a label 'smurf account'. On hover it says the reason, 'low level for this rank' … Work with the soloq rank usually." And: "it should really be visible on the team overview as well".

An enemy whose only known account is a smurf shows a wrong champion pool. That is worth knowing before a match.

## Affected

- **IDs:** ADDED ACC-015, SCOUT-036
- **Screens:** every solo page (accounts in the sidebar), SCR-overview, SCR-teams, SCR-facts (all parts with a heading for each player)

## Regression guards

- ACC-007: name, rank and menu of an account box SHALL CONTINUE TO be there and usable.
- SCOUT-012.S6 and SCOUT-025.S6: boxes and lists SHALL CONTINUE TO keep their size.
- NFR-PERF-001: saving matches and opening pages SHALL CONTINUE TO be as fast as before.

## Risks

- The label is a guess. It says so, names its reason, and never changes a number or an advice.
- About 3 in 10 players in Diamond have a level of 200 or lower (counted in the solo games stored by the boss). The stronger wording is therefore kept for what is as good as certain.

## Other spec updates

- `product/glossary.md`: smurf account, main account.
- `product/assumptions.md`: A-141 the limits, A-142 where the level comes from.
- `design/screens.md`: the label on the screens above.

## History

- 2026-12-30 opened; the request of the boss is the approval
- 2026-12-31 verified; the boss has not tried it yet
