# CR-0024 Mastery on the solo overview

- **Type:** change · **Status:** approved · **Opened:** 2026-12-30
- **Intent:** "Most played" on SCR-overview also shows the mastery points of each champion.

## Why

The boss, 2026-12-30: "In the solo overview, please add the mastery points for a champion in total."

## Affected

- **IDs:** MODIFIED STAT-011
- **Screens:** SCR-overview

## Regression guards

- STAT-011.S1 to S4: the order at the start (most played first) and "Show all" SHALL CONTINUE TO work.
- POOL-009: the points and how often they are asked for SHALL CONTINUE TO be the same.

## Risks

- None: the points are stored already, no new request.

## Other spec updates

- `product/assumptions.md`: A-143, a champion with mastery that was never played in the stored games is not listed here.

## History

- 2026-12-30 opened; the request of the boss is the approval
