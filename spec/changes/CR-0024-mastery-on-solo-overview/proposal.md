# CR-0024 Mastery and score on the solo pages

- **Type:** change · **Status:** verified · **Opened:** 2026-12-30
- **Intent:** The solo pages show the mastery points of each champion played, and the score behind every KDA.

## Why

The boss, 2026-12-30: "In the solo overview, please add the mastery points for a champion in total." Later the same day: "So whenever you show KDA, I also like to see the actual score!!"

## Affected

- **IDs:** ADDED STAT-025 · MODIFIED STAT-011
- **Screens:** SCR-overview, SCR-statistics, SCR-champion

## Regression guards

- STAT-011.S1 to S4: the order at the start (most played first) and "Show all" SHALL CONTINUE TO work.
- POOL-009: the points and how often they are asked for SHALL CONTINUE TO be the same.

## Risks

- None: the points are stored already, no new request.

## Other spec updates

- `product/assumptions.md`: A-143, a champion with mastery that was never played in the stored games is not listed here.

## History

- 2026-12-30 opened; the request of the boss is the approval
- 2026-12-30 STAT-025 added on the request of the boss
- 2026-12-31 verified; the boss has not tried it yet
