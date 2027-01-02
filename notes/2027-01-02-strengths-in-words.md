# The strengths in words

The boss, 2027-01-02:

> Strength page, it gives nice overview, but ideally it had a section with actual statements, in text. Like, you get more solo killed than enemy midlaner, get some insights and actual tips. Add your own insights. If you cannot really find good ones I will think of some.

- A section on SCR-strengths with statements in words, each with the numbers behind it and a tip one can act on.
- Only what the games clearly back up (`checked-formula`): a statement needs enough games, and has to hold on games it was not made from.
- In the terms of diamond and above (`spec/design/direction.md`).
- The boss adds ideas of their own after seeing the first ones.

## What holds (2027-01-02)

Tested by a helper on the stored matches, then again with the code of the app: 4,081 finished ranked and tournament matches, 20 players in a role with 40 games or more (14 people, so each weakness rests on few of them). Sentences made from one half or from 40 games in a row, checked against all other games of the same player. "Confirmed": at least half of the least distance on the same side.

| Sentence | Cases | Confirmed | Other side |
|---|---|---|---|
| All weaknesses | 70 | 96% | 3% |
| All strengths | 234 | 97% | 1% |
| Early takedowns ahead (the least sure) | 15 | 87% | 13% |
| CS at 10 behind | 12 | 92% | 8% |
| CS per minute after 10 behind | 7 | 100% | 0% |
| Lane opponent gets more solo kills | 3 | 100% | 0% |
| Vision score behind | 14 | 93% | 0% |
| Control wards behind | 13 | 100% | 0% |
| Wards cleared behind | 15 | 93% | 7% |
| Quiet lanes | 24 | 92% | 4% |

- With the rule of the table (2.5 uncertainties) 89% of the weaknesses from 40 games were confirmed and 8% turned. So a sentence needs three.
- "In won and lost games alike" was there again in both for control wards (94%), wards cleared (84%), kill participation and CS at 10 (100% and 90%), and too rarely for vision, farm after 10 and a won lane: those are partly the result of the game.
- The only trend that holds is more control wards lately.
- Solo kills of a player and of the lane opponent count on anybody. So "gets more solo kills" is right, and "solo kills you more often" is not shown by it.

**Rejected, because it was luck:** leads that are kept or thrown, wins out of a won or lost lane, long and short games, one champion worse than the others (CS: mostly the pick), opponents by kind, blue and red side, tilt after a loss, long sessions, night and weekend, roams, plates, first tower and first blood, dragons, late deaths, when deaths happen, share of ganks. Low kill participation and few own solo kills as a weakness were the other way round in 20% and 13%.

**Promising, with more data:** how often Teleport is used (held, two players only), where the early deaths are, damage out of the gold against others on the same champion.

## More to improve (2027-01-02, CR-0106)

The boss, after seeing the first sentences:

> strengths! I like actually more weaknesses than strength, idea is to see something to be improved. Like: Dies a lot to ganks; Bad vision score; Dies solo a lot; If team always fights without him before drakes can say need better macro.

**Two new measures hold:**

- **Objectives** (Mid, Bot, Support): the share of the own team's drakes, grubs with heralds, and Barons with a kill or an assist, each kind against what is usual in the role, minus the same of the lane opponent. By kind, because nearly everybody is at Baron and winners take more of them.

  | | Mid | Bot | Support |
  |---|---|---|---|
  | Usual: drakes | 29.9% | 46.0% | 51.4% |
  | Usual: grubs and heralds | 13.6% | 5.4% | 16.7% |
  | Usual: Barons | 57.5% | 84.2% | 74.7% |
  | Swing of one game | 0.369 | 0.344 | 0.405 |

  Worth 4.1 WR points for one swing. Not for Top (too few games) and not for the jungler, who is at 95%. An objective that the team gives up is not in it, and which kind is missed is luck.
- **Wards placed**, for each 10 minutes, against the lane opponent. Swing 1.20 Top, 1.91 Jungle, 1.53 Mid, 1.19 Bot, 3.22 Support. Worth 4.3. Only as a weakness: as a strength it was there again in 74% and the other way round in 16%.

**The rule:** how many uncertainties counts more than how many games. So a sentence needs three from 30 games on. Between 2.5 and 3 it says "Probably", from 40 games on and only for CS, objectives and vision. Below that it is wrong too often.

**What did not hold:** ganks (nobody with enough games is ganked more than the lane opponent), solo deaths out of the kills (the solo kills of both already say it), fights without the player. Vision and deaths go together only a little, so they stand side by side without "because".

**Checked again with the code of the app**, on the same 4,081 matches. Cases overlap, so the number of people is the real size:

| Sentence | Cases / people | Confirmed | Other side |
|---|---|---|---|
| Objectives behind | 8 / 2 | 100% | 0% |
| Objectives ahead | 8 / 3 | 100% | 0% |
| Fewer wards placed | 44 / 4 | 91% | 5% |
| All weaknesses | 133 / 9 | 94% | 4% |
| All strengths | 277 / 10 | 96% | 1% |
| Only what is "Probably" | 28 / 4 | 89% | 7% |

- With 40 games and three uncertainties the two new weaknesses give exactly the cases of the research: 8 / 2 and 41 / 4.
- "Your lowest point", where nothing is behind: below the player's own middle again in 91% of 228 cases, but behind the lane opponent again in only 55%. So it is never called a weakness.
- Still weak: more wards placed as a "Strength" in the table (20 games, 2.5 uncertainties) was there again in only 60% of 40 cases and the other way round in 23%. There is no sentence for it, but the table shows it.
