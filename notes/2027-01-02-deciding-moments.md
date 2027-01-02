# Which moments decide a game?

The boss, 2027-01-02: "a table with most important moments where most gold swapped, or beginning of snowballing etc."

Measured on 894 stored games with their minutes (821 solo and flex, 73 as five), read only. Kills are known in 445 of them.

## What a lead in gold is worth

- **Gold and the minute are enough:** chance = 1 ÷ (1 + e^−x), x = 1.9 × lead in thousands ÷ √(minute + 2).
- **It holds on games it was not made from** (ten parts, each left out once): 55% became 52 to 53%, 65% became 62%, 75% became 71 to 72%, 85% became 81 to 82%, 95% became 94%.
- **It holds at every stage of a game:** minutes 2 to 6, 6 to 12, 12 to 20, 20 to 28 and after that, each group is within 3 points, apart from seven cases.
- **The same lead counts a bit less later:** 2,000 gold are 75% at minute 10, 69% at 20 and 66% at 30.
- **How sure is the 1.9?** Drawn anew 120 times, it moves by about 8% up or down. Solo and flex give the same number. The 73 games as five give a higher one (2.9 against 2.2 in the same form), but they are too few for a formula of their own.
- Shares of all gold, and experience beside it, were tried and were no better (loss 0.527 to 0.533 against 0.517).

## What a moment is

Up to three minutes in which the chance moved by 10 points or more; an edge minute has to bring a fifth of it; the five biggest that do not overlap.

- 99.8% of them have a kill in them, and in 97.9% of those the kills point the same way as the gold. So they are real fights and not noise. (1,934 moments of the 445 games whose kills are known.)
- They hold 58% of all movement of the chance in a game.
- 625 of 894 games have five, 28 have one, 1 has none. Half of them move 2,250 gold or more.
- **Gold alone would pick another one:** only in 44% of the games the moment with the most gold is the one that changed the most. Late swings are big and often change little.

## The snowball

- Half of all winners are ahead for good from minute 12 on or earlier, a quarter only from minute 25 on.
- In 244 games the winner was ahead from minute 3 or earlier. In 629 the sides changed later for the last time, and in 514 of these that minute lies in one of the moments.
- 21 winners were behind in gold when the game ended.
- In 225 games (25%) the loser once had 75% or more.

## What is not known

- Drakes, souls, Baron and who scales better: only the gold they bring counts.
- Other ranks: these are games of a few players around diamond.
- How Riot writes objectives in the minutes: not seen in a real answer yet. The names of the fields are the ones of the library riven (https://docs.rs/riven/latest/riven/models/match_v5/struct.EventsTimeLine.html, looked up on 2027-01-02). What stands in them, such as `BARON_NASHOR` or `HORDE`, and that the team of a building is the one that lost it, is from memory. So the app compares their number with Riot's total of the game. If the form is another one, the games opened until then are stored without them and are not asked for again by themselves; whoever corrects the reader has to open them again (those whose stored objectives do not add up to the totals in `match_raw`).

## Two sentences for the page Strengths that do not hold

Both were tried on the stored games with the finished formula and are not built (2027-01-02):

- **"You throw leads" or "you come back":** counted from the first minute, from minute 5 on, in which a team stands at 75 % or at 25 %. Every player with 47 games or more wins about as many of them as the formula expects; the largest difference is 1.5 times the uncertainty. So it would say something about luck, not about the player. It is also a check of the formula with games chosen in another way: 79 % won where it expected 80 %.
- **"You die first in the moments that go to the enemy":** every role does so in 16 to 24 % of them, the jungler most and top least. The players with enough games lie close to their role.
