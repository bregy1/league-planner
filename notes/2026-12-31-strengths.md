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
