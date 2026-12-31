# Synergies: what holds, 2026-12-31

Two checks before anything is built: what studies say, and what the stored matches of the boss say (3,981 ranked matches, each counted once, general strength of the champions and of the known players taken out). Effects are points of win rate, with the range that holds in 95 of 100 cases.

## In the stored matches: nothing is proven

| Idea | Effect | Matches |
|---|---|---|
| Engage beats enchanters (whole team) | −1.3 (−5.7 to 3.1) | 533 |
| Enchanters beat poke (whole team) | +3.7 (−5.1 to 12.3) | 127 |
| Poke beats engage (whole team) | −2.5 (−13.9 to 9.3) | 71 |
| Poke beats engage (support only) | −6.0 (−12.0 to 0.3) | 264 |
| Team without hard crowd control | +0.2 (−2.5 to 2.9) | 1,300 |
| Team without a front line | +0.7 (−1.7 to 3.0) | 1,769 |
| Team without engage | +0.8 (−1.7 to 3.2) | 1,741 |
| Three or more champions with hard crowd control ahead | +8.7 (0.4 to 16.5) | 146, one of many comparisons, a hint only |

- The five checks proposed below, fixed before looking at the results. "Proven" would need p below 0.01, because there are five:

| Check | Effect | Matches in which only one team had it |
|---|---|---|
| Hardly any crowd control | +7.2 (−17.2 to 28.5) | 41, cannot be tested |
| Nobody starts fights | +0.8 (−1.6 to 3.3) | 1,741 |
| No front line | +0.3 (−2.1 to 2.7) | 1,769 |
| Four or five with the same damage | −3.3 (−6.5 to −0.1) | 1,028, p 0.044, not proven |
| No long range | +0.9 (−1.7 to 3.4) | 2,021 |

- 21 pairings of classes (engage support with a late carry and so on): none passes.
- Duos of people: a pair above average in its first half of games was worse in the second one (7.8 ± 9.9 points). 15 pairs of people could be compared. A good duo record is mostly luck; if it is pulled at all, then with 200 games or more.
- What does hold is the general strength of the champions: where public numbers say +10 points, the matches show +11.9 ± 4.3.
- To see 2 points for the triangle, 19,000 to 275,000 matches would be needed. The app will never have so many of one team.

## In studies

- Which champions play together explains very little of who wins: models with interactions are 0.1 points better than without ([DraftRec](https://ar5iv.labs.arxiv.org/html/2204.12750), 280,000 matches). Who plays what explains far more.
- Real effects of a pair of champions are about ±1 point. Lists of "best duos" with +9 mostly show luck: the same duos had +1 in the patch before.
- The triangle: every guide has another one, and none has data. Support against support, engage is 0.3 points ahead of enchanters and enchanters 0.4 ahead of poke; poke against engage shows nothing (own count over public numbers, 75,000 to 260,000 games each).
- Damage: no effect as long as physical damage is 20 to 80% of the total, worse outside ([iTero](https://www.itero.gg/articles/draft-sq), 1 million games).
- Crowd control, front line, engage: no measured effect found anywhere.
- All of this is solo queue. For teams that talk to each other nobody has numbers.

## Proposal

The clickable preview is `spec/design/mockups/synergies.html`: who wins with whom, what the team has and lacks during the draft with advice for the open role, and the page of the champion labels.

1. **Labels for every champion**, to see and to correct: crowd control strong, some or little; starts fights; front line; protects; long range; kind of damage; late.
2. **Checks per team** as a remark without points: hardly any crowd control, nobody starts fights, no front line, four or five with the same damage, no range. Each names the open role that can fix it. Between picks that are close anyway, the one that fills a gap stands first, with the reason: "Leona: you have no crowd control yet".
3. **Points only for what is counted:** the public number of a champion pair, pulled hard (half at 2,000 games, at most ±2 points). OP.GG offers these numbers through the interface the app uses already.
4. **The triangle as a remark**, named as an opinion of players. "Poke beats engage" is left out, because the numbers lean the other way.
5. **Duos of people:** games, win rate, what both win without each other, and the range. No advice from it.
6. The labels and rules can be changed by the team, so a rule they believe in can be added. The app says "your rule" there, not "measured".

## Pairs against pairs, and lists that never run empty (2026-12-31, later)

**Pairs that answer pairs.** Public numbers for two champions against two others do not exist, but the single matchups can be added up: four of them for a pair against a pair, 25 for a team. Each is pulled first (half at 1,000 games), and the general strength is taken out.

| Added up | A promised +10 brings | Matches |
|---|---|---|
| All known matchups of both teams (the main question) | +4.7 (0.9 to 8.5), p 0.016 | 3,842 |
| Same lane only | +6.7 (−1.1 to 14.1) | 3,842 |
| Other roles only | +4.4 (−0.2 to 9.0) | 3,817 |
| Bot and support against bot and support | +3.8 (−4.9 to 12.3) | 3,076 |
| Jungle and mid against jungle and mid | +10.7 (1.4 to 19.2), p 0.024 | 3,007 |

All point the same way, and about half of what is promised arrives. This is the first thing beside the general strength that shows in the stored matches. Not proven after correction for six comparisons, and the public numbers are those of today, not of the patch a match was played in. Usual size for two teams: ±4 promised, so about ±2 real.

**Which rule fills a list of pairs.** 1,200 invented pairs with known true effects (spread 1 point, half of them with fewer than 300 games), 300 times:

| Rule | Rows | Number shown | True | Not really good |
|---|---|---|---|---|
| Highest win rate | 10 | +18.6 | +0.3 | 40% |
| Highest with 100 games or more | 10 | +9.2 | +0.7 | 27% |
| Highest with 1,000 games or more | 10 | +3.5 | +1.6 | 5% |
| Only what is proven, corrected for the many pairs | 0 to 8 | +3.1 | +2.1 | 0% |
| **Pulled to the average (half at 2,500 games), the highest ten** | 10 | +1.6 | +1.8 | 1% |

So nothing is cut off. Every pair is pulled, then sorted, and the list always shows the same number of rows. With hardly any games (half of the pairs below 60) 11% of the ten are wrong. If no pair were better than another, the ten would still look like something: the app first has to compare how far the pairs lie apart with what luck alone would give, and say so when nothing stands out.

## Does an established method exist? (looked up 2026-12-31; DraftGap checked at the source, the studies read by a helper only)

- **For the numbers: yes.** Pulling every pair to an average by its number of games is the usual way when there are many small groups (empirical Bayes, [Gelman, Hill, Yajima](https://arxiv.org/abs/0907.2478); in statistics of regions "Fay-Herriot"). The free tool [DraftGap](https://github.com/vigovlugt/draftgap) (MIT licence) does it for League with 250 to 3,000 added games. It leaves engage and poke out on purpose. Its data come from Lolalytics, so only the idea is used here, no data and no code.
- **How large pairs are:** a model for Heroes of the Storm found pairs of one team 1.7 to 1.8 points apart and pairs of opponents 1.1 ([study](https://arxiv.org/abs/2611.38323)). A model for League gained 0.1 points of accuracy from it ([DraftRec](https://ar5iv.labs.arxiv.org/html/2204.12750)).
- **For labels that answer labels, or one that needs two: no.** Nothing found beyond opinions in guides, and the stored matches are far too few to find out. So these stay rules of the team.
- **What the guides agree on:** engage beats poke, and protection beats engage. They disagree on picks against engage and on split push. "Poke beats engage" is the opposite of what they say.
- **Labels:** the classes of Riot's Data Dragon and Community Dragon may be used. The LoL Wiki refuses programs, so it is not read.
- **What enemies pick next:** what is often picked together says more than what wins together. Until a test shows that it improves the guess, it is a remark.
