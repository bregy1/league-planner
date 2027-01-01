# What a player is good and bad at: what can be measured (2026-12-31)

Tested by a helper on the stored matches (about 4,000 matches, 20,000 pairs of lane opponents). Results of single players are private and not in here.

**The rule for a statement.** For each game: the player minus the direct lane opponent, divided by the usual spread of one game in this role. A statement is made only with 40 games in the role, an average of 0.15 or more, 2.5 standard errors or more, and the same sign (0.10 or more) when won and lost games count equally. Of 202 statements from one half of a player's games, 91% were confirmed in the other half, 3.5% had the opposite sign, none was clearly reversed. With signs drawn at random, 1.3% of the cases still gave a statement.

**Measures that hold** (both halves of a player's games agree; win chance for one spread, with the other lanes even):

| Measure | Halves agree (odd/even, old/new) | Win chance |
|---|---|---|
| Lane clearly won (Riot's own mark) | .73 / .72 | 11.5 points |
| Early takedowns | .53 / .62 | 11.3 |
| CS at 10 minutes (not support) | .58 / .73 | 12.1 |
| Own solo kills (top, mid, bot) | .86 / .69 | 10 |
| CS per minute after 10 (not support) | .76 / .70 | 21, partly because winners farm more |
| Vision score per minute | .82 / .77 | 6.3 |
| Control wards | .94 / .84 | 2.3 |
| Wards cleared | .66 / .67 | 3.5 |
| Deaths | .40 / .14 | 36, mostly because losers die more |
| Kill participation | .66 / .69 | 15 |

"Work on this first" is the distance times the win chance, with at most 15 points for the win chance (a judgement). The first weakness of one half was a weakness in the other half in 35 of 35 cases.

**Catch:** nearly everybody whose games are stored dies less than the lane opponent. So a weakness in deaths will almost never appear.

**Rejected:** first blood, roaming kills, skill shots, crowd control, damage share, plates, gold after 15, level lead. They are luck, the choice of champion, or a result of winning.

**Not possible with what is stored**

- "Gets ganked a lot", "gets solo killed a lot": the course of a match is loaded with every kill (who, where, when), but the app keeps only gold, minions and experience. With the kills kept, one question for each older match would bring them back: about 2 minutes for 100 games. Riot keeps the course for one year.
- "Struggles late": the win rate by length of the game does not agree between the halves; a gap of 10 points needs about 600 games. "Farm after 10 minutes" is the honest substitute.
- "Throws leads", "tilts after a loss": within luck for nearly everybody.

## Usual spread of one game, by role

Standard deviation of the difference to the lane opponent in one game, over about 20,000 pairs. The distance of a player is their average difference divided by this.

| Measure | Top | Jungle | Mid | Bot | Support |
|---|---|---|---|---|---|
| lane clearly won | 0.60 | 0.44 | 0.48 | 0.49 | 0.41 |
| early takedowns | 3.33 | 4.32 | 4.04 | 4.75 | 4.91 |
| CS at 10 | 20.18 | 13.79 | 16.56 | 16.96 | - |
| solo kills | 2.32 | 1.63 | 2.18 | 1.27 | 0.67 |
| solo killed | 2.32 | 1.63 | 2.18 | 1.27 | 0.67 |
| CS per minute after 10 | 2.13 | 2.60 | 2.04 | 2.02 | - |
| vision score per minute | 0.32 | 0.42 | 0.34 | 0.32 | 0.69 |
| control wards in 10 minutes | 0.43 | 0.83 | 0.58 | 0.45 | 1.33 |
| wards cleared in 10 minutes | 1.62 | 1.27 | 0.80 | 0.95 | 1.57 |
| deaths in 10 minutes | 1.54 | 1.59 | 1.51 | 1.54 | 1.57 |
| kill participation in points | 21.28 | 20.62 | 21.01 | 22.73 | 20.75 |

Solo kills have no opponent to compare with, so they are measured against the usual number of the role: 2.42 top, 1.35 jungle, 2.14 mid, 0.89 bot, 0.29 support.

## Is 20 games enough? (2027-01-01)

Statements from a stretch of games, checked against all other games of the same player in the same role (22 players with a role, 30 of them with one champion, 40 games or more each). "Confirmed": the other games lie at least half as far on the same side.

| From | Statements in | Confirmed | Other sign |
|---|---|---|---|
| 20 games in a role | 15% of the cases | 87% of 356 | 5.3% |
| 40 games in a role | 24% | 88% of 263 | 3.4% |
| 20 games on one champion | 17% | 96% of 171 | 2.3% |
| 40 games on one champion | 28% | 94% of 80 | 1.3% |

Solo kills alone: 68% of 31 statements from 20 games, 81% of 16 from 40. Deaths alone: 89% of 27 against 75% of 28.
