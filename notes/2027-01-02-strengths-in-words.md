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
