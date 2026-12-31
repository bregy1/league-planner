# ADR-0010 The formula, checked against real matches

- **Status:** accepted · **Date:** 2026-12-31
- **Decided by:** the boss · **Prepared by:** Claude, with a test on the stored matches
- **Affected spec IDs:** POOL-002, SCOUT-014, SCOUT-016, DRAFT-008, DRAFT-013, DRAFT-015 (built with CR-0027)
- **Supersedes:** — (changes constants of ADR-0005 point 1, ADR-0007 and ADR-0009 points 3 and 5) · **Superseded by:** —

## Context

The boss, 2026-12-29: predict with the data there is, "and then actually confirm the results", again and again until the maths is right. "We don't want an AI but a predictable algorithm", and no recommendation instead of a bad one.

## How it was tested

Every stored match was predicted with only the matches before it, and then compared with what happened: 3,883 matches, 4,743 games of nine players. Rules were changed on one part of the matches and checked on another; the last part (527 games) was opened once, at the end. What real matches cannot show, because the truth behind them is unknown, was tried in invented worlds in which it is known. All ranges hold in 95 of 100 cases.

## What came out

| Question | Result |
|---|---|
| Does the app know what somebody takes next? | The first name is right in 28.4% ± 2.0, the most played champion in 26.9% ± 1.9. The names from 10% on contain the pick in 46% |
| Are the chances honest? | Yes. Said 12, 17, 24, 35, 45, 55%, happened 12, 17, 23, 36, 40, 54%. In flex with two or more of a team they are too high: said 49%, happened 36% |
| Does "+3 points" mean 3 points more? | Not proven. Factor 0.75 ± 0.65, where 1 is "exactly as said" and 0 is "says nothing" |
| Which part of the value carries it? | How strong a champion is in general: 1.28 ± 0.43, the only proven part. Lane 0.72 ± 0.80, the other enemies 0.42 ± 0.99, how well it is played 0.44 ± 1.14 |
| Does winning much with a champion go on? | Hardly. After 20 games with 58% or more (63.3% on average) they won 53.8% ± 3.4 of the next ones, with an average of 53.5% on everything |
| Do pairs that won together go on winning? | Not known: +4.5 ± 8.1 points |
| How often does the app advise although nothing differs? (invented) | Today in 33% of the roles, with three times as many games in 62%. That is too often |
| How often is the advice right when there is a difference? (invented) | 82 of 100 |

## Checked again with the app of 2026-12-31

| Question | Today | Proposal |
|---|---|---|
| Real games, enemies not known yet: how often is one champion named? | 63% | 27% |
| Invented, nothing differs: how often is one named all the same? | 34% | 4% |
| Invented, real differences: how often is the named one really better? | 83% | 88% |
| Real games in which the player took the named champion: won above the own average | +4.0 ± 3.8 | +3.7 ± 5.1 |

New finding, on target bans. The app takes up to 6 points from a one-trick on every other champion, because a public study says so (ADR-0007). In the stored games one-tricks won their other champions no less than usual: -0.3 ± 7.5, from 175 games. That is too few to refute the study, and it does not confirm it either. In invented worlds a value of 3 is nearest to the truth whether one-tricks lose 0, 3 or 6 points: the app says 3.1, true are 2.6, 4.2 and 5.8.

## Proposal

1. **Own results are pulled with 200 games instead of 100**: `(w + 200 × p) / (n + 200)`. The champions of one player differ less than assumed: the matches suggest a pull of about 500, with a range from 117 to no limit. 200 is the careful step in that direction.
2. **Advice from 2.5 points on instead of 2.** Together with point 1, advice without a real difference falls from 33% to 4% (from 62% to 10% with three times the games), and stays right in 81 to 88 of 100 cases. The price: with a real difference the app speaks in 42% of the roles instead of 66%.
3. **"Wins much with a champion"** only if the pulled win rate `(w + 100 × p) / (n + 100)` is 5 points or more above the player's average. Today's rule finds somebody in 84% of the matches even where nobody is better than usual; the new one in 7%, with three times the games in 17%.
4. **The most played champion stands beside the chances**, because it is nearly as good a guess.
5. **Pairs and blind picks stay remarks** and never give points.
6. **One-tricks lose up to 3 points on other champions instead of 6** (added on 2026-12-31).

Nothing changes in the matchups, the chances and the roles.

## Options

- **A) All six points** (recommended): fewer recommendations, and those that remain mean more.
- **B) Only point 3 to 5:** the numbers stay as they are, and the app goes on advising in a third of the cases without a reason.
- **C) Wait for more matches:** the parts that are not proven need 16,000 to 28,000 matches each for a clear answer. The season does not have that many.

**Recommendation (Claude):** A. Reversal cost: low, the constants live in one place.

## Not verified

- League matches: none are stored yet. All tested matches are ranked ones.
- That advice wins matches. On the last part no version was better than the player's own average: the difference one champion makes is small against everything else in a match.
- The invented worlds rest on assumptions about how far champions of one player differ. 2.5 and 4 points were tried.

## Decision

A, all six points. The boss chose the recommended answer in each of four questions on 2026-12-31: name one champion "only when clear", "wins much with" only with proof, one-tricks count half, pairs stay a remark. Point 4 and the blind picks were not asked again; they follow the recommendation.
