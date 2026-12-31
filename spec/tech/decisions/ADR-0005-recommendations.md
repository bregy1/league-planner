# ADR-0005 Maths decides, AI explains

- **Status:** accepted · **Date:** 2026-12-27
- **Decided by:** the boss · **Prepared by:** Claude, with a research agent
- **Affected spec IDs:** POOL, CNTR, DRAFT, REVW
- **Supersedes:** — · **Superseded by:** ADR-0007 for point 5; ADR-0010 for the weight of 100 games in point 1, which is 200 now

## Context

The boss prefers plain logic for v1 and v2, "as mathematically correct as possible", and asks whether AI makes sense for picks, counters and game reviews, and what it costs.

## What the research says

- **The draft decides little.** Serious studies predict the winner from picks alone in about 54 to 56 of 100 games. The tool may say "slight edge", never "you win".
- **A neural network gains about one point** (55.9% against 54.7% for a simple sum, in a test by the network's own developer) and needs millions of matches. Not worth it.
- **For language models there is no evidence of better picks.** They can explain numbers well.

## The maths

Everything is shown as win rate points; 25 points equal 1.0 in log-odds near 50%.

1. **Estimate for a champion.** `(wins + 100 × p0) / (games + 100)`. `p0` is my average, corrected by the champion's general strength and by a deduction while the champion is new to me: 5 points in the first game, half after 5 games, almost nothing after 25. Recent games count more (half after 90 days). _Example: 7 wins in 10 games with an average of 52% gives 53.6%, likely range 47.6 to 59.7%._
2. **Merged matchup.** Per source, how much better or worse than the two champions' general strength suggests. Averaged by number of games, then reduced by `n / (n + 1000)`, where `n` is the larger source and not the sum, because both probably count the same matches. _Example: 54% in 2,000 games and 56% in 800, with 51% expected, gives +2.4 points._
3. **Draft value of a pick.** Lane matchup + matchups with the other four enemies + synergy with own picks + how well the player plays it. Shown as four parts and a total. Differences under 2 points count as a tie.
4. **Coverage.** "Good into 3 of 5" counts the enemies against whom the advantage is reasonably certain.
5. **Bans.** How hard a champion is for my pool × how often I meet it. _For the bans against a team, ADR-0007 replaces this._

The constants (100, 90 days, 1,000) live in one place and are checked against real results once enough games are stored.

## Can AI review a whole game?

Partly. Riot's timeline gives position, gold and level every minute, and all kills, objectives and items. Condensed to about 2,000 tokens of text, an AI can find turning points, repeated death patterns and gold lost in lane. It cannot judge skill shots, wave control, vision or intentions. Dropping in a replay file does not work: its format is closed and changes with every patch. Video analysis costs far more and still misses fast action.

**Cost per use** with Claude, prices of December 2026, including 3,000 tokens of thinking for a review and 1,000 for a draft:

| Model | Game review (4,000 in, 4,500 out) | Draft explanation (3,000 in, 1,500 out) | 50 reviews |
|---|---|---|---|
| Haiku 5.5 | under 1 cent | under 1 cent | about 0.13 dollars |
| Sonnet 5.6 | about 5 cents | about 2 cents | about 2.70 dollars |
| Opus 5.6 | about 11 cents | about 4 cents | about 5.30 dollars |

## Options

- **A) Maths for all recommendations, AI from v3 for explanations and game reviews** (recommended): every number can be traced; no cost in v1 and v2.
- **B) AI recommends picks:** quick to build, but results cannot be checked and change from question to question.
- **C) Own trained model:** very high effort for about one point.

**Recommendation (Claude):** A. Reversal cost: low.
**Not verified:** how well solo queue numbers fit five friends playing together (no study found); quality of AI reviews on our own games, to be tried on five known games before building.

## Decision

A, accepted by the boss on 2026-12-27.

## Consequences

- Timelines are stored from slice 1 on, so that v3 can review old games.
- The word "estimate" is used, never "rating" or "MMR"; Riot forbids alternatives to its ranking.
- The AI model is chosen at the start of v3 with a small comparison.
- **Sources (checked 2026-12-27):** [DraftGap method](https://github.com/vigovlugt/draftgap), [comparison sum against network](https://loldraftai.com/blog/draftgap-vs-loldraftai-comparison), [DraftRec study](https://ar5iv.labs.arxiv.org/html/2204.12750), [learning curve per champion](https://winrate.gg/articles/how-many-games-to-learn-a-champion), [condensed match data for AI](https://www.mdpi.com/2076-3417/15/13/7190), [Claude prices](https://platform.claude.com/docs/en/about-claude/pricing)
