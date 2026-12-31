# ADR-0009 How the draft advises

- **Status:** accepted · **Date:** 2026-12-28
- **Decided by:** the boss, with the mockup `matches.html` · **Prepared by:** Claude, with own measurements
- **Affected spec IDs:** DRAFT, MATCH, SCOUT
- **Supersedes:** — (makes point 3 and 4 of ADR-0005 precise) · **Superseded by:** ADR-0010 for the 2 points of point 5, which are 2.5 now

## Context

The boss, 2026-12-28: "a very specific draft recommendation based on their and our team", from statistics, mastery and how well somebody plays a champion, "but we prefer no recommendation instead of a bad one". ADR-0005 decided that maths decides and named the parts. Open were: which numbers exist for the other four enemies, what an enemy counts who has not picked yet, and when the app stays silent.

## What was measured on 2026-12-28

| Question | Result |
|---|---|
| Are there numbers against enemies of other lanes? | Yes. The page of a champion on Lolalytics that is loaded already holds them for all five enemy roles. **No further request is needed** |
| How much do pairs really differ, without chance? (8 champions, 3,000 pairs) | Lane 1.3 points, bot against support 1.2, with a jungler 1.0, all others 0.8. So the other four together weigh more than the lane |
| How many games until such a number counts half? | Lane about 1,500, bot against support 1,600, with a jungler 2,600, others 3,500 |
| Good pairs in the own team? | OP.GG lists only ten partners per champion and role, with differences of 1 to 2 points in both directions |
| Does the general strength of the ten champions say something about real results? (1,841 stored matches) | Yes: factor 1.1 ± 0.6, where 1.0 means "exactly as assumed" |
| Do own results on a champion and the deduction for new ones? (1,779 games) | They point the right way, but so few games prove nothing: factors 0.9 ± 1.6 and 2.1 ± 3.1 |
| Can the next pick of a player be told from the games before? (1,348 games) | The first guess is right in 36 of 100 games, one of the first three in 61. What matters: the percentages are honest. Said 29, 49 and 67%, happened 31, 45 and 68% |
| When is advice better than silence? (simulation with 60,000 invented player pools; holds only if its assumptions do) | Ahead by 2 to 3 points: right in about 7 of 10 cases. 3 to 5: about 8 of 10. 5 and more: 9 of 10. Two champions less than 2 apart: 55 of 100, a coin toss |

## Proposal

Everything in win rate points, as in ADR-0005 and ADR-0007.

1. **Value of a pick** = how well the player plays it + how strong it is in general + its matchups against all five enemies.
2. **Matchup** as in ADR-0005 point 2, with `n / (n + k)`: k stays 1,000 in the lane, as the pages for counters show it; 1,600 for bot against support, 2,600 where a jungler is involved, 3,500 for all others.
3. **An enemy who has not picked yet** counts with what they probably take: every champion of the player that is left, times its chance. Chance = games of the champion in the role / (all those games + 5), newer games count more (half after 30 days). The five stand for "something else", which counts 0.
4. **Ahead by** = value of the pick − average of the player's other champions that are left, weighted by games. If the others have fewer than 10 games together, a new champion fills them up. This can be compared between players, because each stands against their own (ADR-0007).
5. **The app stays silent** in a role unless the best champion is known and ahead by 2 points or more. All known champions less than 2 points behind the best are named with it as equally good. **Known:** 10 games or more in the role, or 3 games and 100,000 mastery points.
6. **Bans:** ADR-0007, with the state of the draft: only roles they have not picked, our real picks in place of our pool, and the chance from point 3 in place of the share. A ban is suggested from 2 points on.
7. **Roles** of picked champions: of all 120 ways to give them out, the one with the highest product of the chances. Under 70% certainty the page asks.
8. **Good into n of m** counts the picked enemies against whom the matchup is +0.3 or better.
9. **Own team:** no points for pairs. Ten partners per champion are too few, a missing one would look like a bad one. Shown as facts: games won together, and the kind of damage of the team, measured in the stored matches (enough games for all 173 champions).

## Options that were not taken

- **Always show the best of the list:** in a role with a tie the first is right in 55 of 100 cases. That is the bad advice the boss does not want.
- **Add points for pairs from OP.GG:** see 9.
- **Learn the weights from the own matches:** far too few games for it, as the measured ranges show.

## Decision

As proposed. The boss accepted the mockup and the rules on 2026-12-28: "that looks promising".

## Consequences

- Matchups are stored with the role of the enemy; the table grows about five times, to some 25,000 rows.
- The numbers are from ranked games. How well they fit five friends in a league cannot be told before there are results; the matches stored from now on (MATCH) are what it will be checked with.
- **Not verified:** the simulation rests on assumptions about how far the champions of one player differ (1.5 to 5 points were tried, the results hardly changed).
