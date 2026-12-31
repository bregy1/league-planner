# ADR-0007 What a ban takes away from a player

- **Status:** accepted · **Date:** 2026-12-28
- **Decided by:** the boss, with "Build it" on the mockup · **Prepared by:** Claude, checked by a second agent with own calculations
- **Affected spec IDs:** SCOUT, DRAFT
- **Supersedes:** ADR-0005, point 5 (bans) · **Superseded by:** ADR-0010 for the 6 points of a one-trick, which are 3 now

## Context

The boss wants to see "what would make sense to ban, like one tricks and most played champs, and also possible counters". Counting games alone is not enough: a much played champion against which we have a good answer needs no ban.

## The maths

For each champion of an opponent, in win rate points:

1. **Edge** = their estimate on it − our best answer to it. The answer is the best of our player's champions with 10 games or more: own estimate + matchup. How strong their champion is in general is left out of the matchup here, because it is in their estimate already and would count twice.
2. **Ban value** = share of their games on it × (edge on it − average edge of their other champions, weighted by games).

_Example: 77% of the games on Fiora, edge +3.9, others on average −5.9: 0.77 × 9.8 = 7.6, shown as 8._

What a ban takes away has two parts that can be shown: how much better they are on it than on their other champions, and how much harder it is for our player.

**Two additions to the estimate of ADR-0005, for this page only:**
- Mastery counts as experience, about 600 points a game. Of an opponent we see 100 games, not all of them.
- **One-tricks:** such players fall further on other champions than most, so their others lose up to 6 more points. All three limits are gradual, so that a single game never decides: nothing at 50% of the games on one champion, everything from 70%; nothing at 20 games in the role, everything from 40; everything for another champion with 15 games or fewer, nothing from 25. The three are multiplied. Gone champions count for the 50% to 70%.
- If their other champions have fewer than 10 games together, they are filled up to 10 with a champion they would have to learn (average − 5 points).

## How sure is it

- Range: value ± 8 × share, or ± 11 × share with fewer than 30 games of the player.
- Words instead of ranks: **worth a ban** (the whole range is above 0, and the champion has a quarter of their games or more), **probably** (2 or more, range reaches 0), **gains little** (under 2; not listed). The words follow the whole number that is shown, so 1.5 counts as 2.
- One champion of two enemies is one ban: the values are added, because only one of them can play it in a game; the half ranges are added as squares.
- Under 10 games on a champion: no value. Under 30 games of the player: "few games", and it loses every tie.
- Under 2 points apart is a tie, as everywhere.

## What it does not say

- Win rates of two players are never compared: they were won at different ranks. Ranks, games and shares stand side by side, and nobody "leads a lane".
- Values of several bans are not added up: after one ban they play something else.
- The points are win rate of a whole game in solo queue. In a team match, with the ban expected, about half of it is realistic (judgement, not measured).

## Options

- **A) As above, shown as words with the number and its two parts** (recommended).
- **B) Only facts:** share of the games, and the gap to the next champion. Cannot be wrong, but leaves the weighing to the reader.
- **C) Share of the games alone:** would put a champion we answer well at the top.

**Recommendation (Claude):** A. Reversal cost: low.

## Checked again (2026-12-28)

A third agent wrote the maths again from this text and compared 400 invented teams: no fault in the calculation. Its findings are the gradual limits (before, the 60th of 100 games moved a value from +0.3 to +3.9), the general strength that counted twice, the same champion of two enemies, and the quarter for "worth". With invented players whose true skill is known, a "worth a ban" is listed again with new games in 96%, a "probably" in 67%, and the range holds the true value in 93% or more.

## Decision

A. Accepted with the mockup on 2026-12-28.
**Not verified:** how well the values fit real matches. The constants (600, 60%, 6 points, 8 and 11) are derived from [one study on learning a champion](https://winrate.gg/articles/how-many-games-to-learn-a-champion), [one on mastery](https://itero.gg/articles/mastery-a-statistical-summary) and an own simulation; they live in one place and can be changed.
