# CR-0027 The checked formula

- **Type:** change · **Status:** verified · **Opened:** 2026-12-31
- **Intent:** The numbers behind every advice are those that held in the test on real matches and in invented worlds (ADR-0010).

## Why

The boss, 2026-12-29: "do predictions and then actually confirm the results … This is really the core". The test showed that the app named a champion too often without a reason. The boss chose on 2026-12-31: only when clear, only with proof, one-tricks count half, pairs stay a remark.

## What changes

1. Own results are pulled towards the average with 200 games instead of 100.
2. One champion is named from 2.5 points on instead of 2.
3. "Wins much with a champion" needs 5 points above the own average, after few games were pulled towards it. Before, 58% was enough.
4. A one-trick loses up to 3 points on other champions instead of 6.
5. The most played champion stands beside the chances.
6. Pairs and blind picks stay remarks. Nothing changes there.

## Affected

- **IDs:** MODIFIED POOL-002, SCOUT-014, SCOUT-016, DRAFT-008, DRAFT-013, DRAFT-015
- **Screens:** SCR-pool, SCR-counter, SCR-facts, SCR-match (all show other numbers), nothing new to learn

## Regression guards

- DRAFT-014: a ban SHALL CONTINUE TO stand out from 2 points on.
- DRAFT-012.S2: champions less than 2 points behind the best SHALL CONTINUE TO be named as equally good.
- CNTR-004: own games in a matchup SHALL CONTINUE TO be pulled with the weight of 100 games (A-63).
- DRAFT-010, DRAFT-015.S1: roles and chances SHALL CONTINUE TO be the same.
- NFR-PERF-001: the draft SHALL CONTINUE TO answer in 200 ms.

## Risks

- Advice becomes rarer: in the stored games one champion is named in 27% of the roles instead of 63%. That is the wish of the boss.
- "Worth a ban" becomes rare, because the values are smaller and the range stays as wide (A-146). "Probably worth a ban" takes its place.

## Other spec updates

- `tech/decisions/`: ADR-0010 accepted; ADR-0005, ADR-0007 and ADR-0009 name it.
- `product/assumptions.md`: A-145, A-146.
- `design/mockups/team-data.js`: the maths of the mockup, which the tests compare the app with.

## History

- 2026-12-31 opened; the answers of the boss to ADR-0010 are the approval
- 2026-12-31 SCOUT-016.S4 dropped: it contradicted DRAFT-001.S5, which is newer and built (the question is about what they take most likely)
- 2026-12-31 verified
