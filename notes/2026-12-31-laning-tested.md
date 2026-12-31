# What the stored matches say about lanes, dragons and winning, 2026-12-31

4,016 ranked matches (solo and flex), 820 of them with gold minute by minute. Everything about champions was learned on one half of the matches and tested on the other. "Won clearly" is Riot's own mark for a lead of about 20 % in gold and experience after the laning phase; in the stored courses such a player is 42 % ahead in gold at 15 minutes in the middle case.

## What holds

| Question | Answer |
|---|---|
| How often is a lane won clearly? | Top 36 %, bot 24 %, mid 23 %, jungle 20 %, support 17 % of the matches |
| What is it worth? | One lane more than they have: 69 % of the matches won. Two more: 86 %. Three more: 94 % |
| What is 1,000 gold at 15 minutes worth? | About 11 points of win rate, the same in top (12 ± 3), jungle (13 ± 4), mid (10 ± 3) and bot (11 ± 3); support 5 ± 6 |
| Who pushes the lane? (minions at 10 minutes) | The champions say it. When the app would say "this side pushes", it was right in 69 % (difference of 5), 72 % (8) and 78 % (12) of the lanes. In mid the player adds something, in top and bot not |
| Ranged against melee | 4 minions more at 10 minutes in top and mid, but no more clear leads and no more wins |
| Who takes towers? | In top the champions say it very well (0.40), in mid a little (0.15), in bot hardly (0.11) |
| Who wins the lane clearly? | The favoured side does it two to three times as often as the other one, for example bot 18 % against 6 %. But in three of four lanes nobody does |
| Gold at 15 minutes | The fifth of the pairings with the best forecast is about 1,000 gold better than the worst one in top, jungle and bot. In mid nothing to see |
| Jungle after 15 minutes | Some junglers gain clearly more from 15 to 25 minutes: 1,200 gold between best and worst fifth |
| First dragon | Who has it wins 62 %. Leads of bot (17 ± 6) and jungle (15 ± 7 points for each 1,000 gold at 8 minutes) decide it, top not at all. From the champions alone the forecast is right in 57 to 61 % |
| Dragons and winning | 0: 5 %, 1: 24 %, 2: 56 %, 3: 71 %, 4 and more: 88 %. A team gets four in 35 % of the matches |
| First Baron | Who has it wins 80 % |
| Length | Half of the matches end between 26 and 34 minutes, 20 % before 25 |

## What does not hold

- **Champions that win their lane do not win more matches** (49 to 51 %). A good lane is part of the plan and no reason to pick somebody.
- **Volatile lanes.** Only in top do the champions say how often somebody runs away with the lane (29 % against 45 %). In mid, bot and jungle not. Two supports that start fights: 24.6 % against 21.3 %, too close to say.
- **Which champion needs the lead**, and "ahead means won" for a champion: nothing to see, not even in lanes that were even.
- **Late carries** win 45 ± 5 % of the matches under 25 minutes and 50 to 52 % afterwards. They lose the lane clearly nearly twice as often as they win it (303 to 167) and still win as many matches. A tendency.
- **Baron damage.** The champions of a team do not say who gets the first Baron.
- **Crowd control of a lane and kills of the own jungler early:** 5.3 to 5.7 with the support, 5.6 to 5.7 with mid. Too little to call a gank safe because of it.
- **How long a match lasts** by the ten champions: 28.7 against 30.8 minutes. Not enough for "win before 25 minutes".

## Second test, 04:20: volatile lanes by a list of champions

The first test asked whether a champion's own stored games say how volatile its lanes are. They do not. A list of 32 typical snowball champions, written down before the test, does. How often somebody wins the lane clearly, by the number of such champions in it (3,975 matches):

| Lane | None | One | Two or more |
|---|---|---|---|
| Top | 34 % ± 2 | 39 % ± 3 | **56 % ± 8** |
| Mid | 21 % ± 2 | 27 % ± 3 | **34 % ± 9** |
| Bot (four champions) | 23 % ± 2 | 26 % ± 3 | **30 % ± 6** |
| Jungle | 19 % ± 2 | 20 % ± 2 | 20 % ± 4 |

So a lane with two of them is volatile, except in the jungle, and is won clearly 1.5 times as often as the average lane in top and mid, 1.25 times in bot. A second list with "early all-in" champions adds nothing.

**Outscaling stays a remark.** With a list of 32 late champions, a team with two more of them wins 45 % ± 8 of the matches under 25 minutes, 55 % ± 5 between 25 and 35, and 50 % ± 8 after that. A tendency, no proof.

## What follows for the two pages

1. **Say with a number:** who pushes, who wins the lane how often, what a lead is worth, the dragons, the value of a second lane.
2. **Say as a remark, with its origin** ("guides", "your label"): where a gank is easy, who scales, what a composition wants, Baron.
3. **Not said:** "a kill is almost certain", "win before 25 minutes", exact chances for the soul.

## "Has to be 2k ahead at 15"

This can be worked out for a pairing with a public number for gold at 15 minutes (metabot.gg, ADR-0011) and the public win rate that is there already:

    gold needed at 15 = average lead + (50 − win rate) / 11 × 1,000

Example with invented numbers: our bot is 200 gold ahead on average and wins 47 %. Then it needs 200 + 3 / 11 × 1,000 = about 470 gold to have even chances. With 5,000 games for a pairing the result is right to about 130 gold; with 1,000 games to about 300. The stored matches alone have far too few games for each pairing.

## For the future

The app keeps gold, minions, experience and level minute by minute, but not when dragons, towers and kills fell. For "the first two dragons" and "who dies to ganks" these events have to be kept as well when a match is loaded; for the 820 that are there they would be asked for again (about 15 minutes).

## How the percentages for a lane are worked out

Champion and role: lanes won clearly minus lanes lost clearly, pulled to the average of the role. The pull decides whether a promised difference comes true (learned on one half, tested on the other; 1 = all of it, each ± 0.2 to 0.35):

| Pull (games) | Top | Jungle | Mid | Bot with support |
|---|---|---|---|---|
| 20 | 0.49 | 0.67 | 0.55 | 0.54 |
| 50 | 0.68 | 0.91 | 0.74 | 0.69 |
| **100** | **0.96** | **1.26** | **1.01** | **0.89** |
| 200 | 1.47 | 1.93 | 1.50 | 1.24 |

So 100 games. For minions at 10 minutes 20 games are right (1.02, 1.04, 0.96). With 4,016 matches both champions of a lane have 20 games or more in 88 to 97 % of the lanes.
