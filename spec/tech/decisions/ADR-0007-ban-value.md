# ADR-0007 What a ban takes away from a player

- **Status:** accepted · **Date:** 2026-12-28
- **Decided by:** the boss, with "Build it" on the mockup · **Prepared by:** Claude, checked by a second agent with own calculations
- **Affected spec IDs:** SCOUT, DRAFT
- **Supersedes:** ADR-0005, point 5 (bans) · **Superseded by:** —

## Context

The boss wants to see "what would make sense to ban, like one tricks and most played champs, and also possible counters". Counting games alone is not enough: a much played champion against which we have a good answer needs no ban.

## The maths

For each champion of an opponent, in win rate points:

1. **Edge** = their estimate on it − our best answer to it. The answer is the best of our player's champions with 10 games or more: own estimate + matchup.
2. **Ban value** = share of their games on it × (edge on it − average edge of their other champions, weighted by games).

_Example: 77% of the games on Fiora, edge +3.9, others on average −6.4: 0.77 × 10.3 = 8._

What a ban takes away has two parts that can be shown: how much better they are on it than on their other champions, and how much harder it is for our player.

**Two additions to the estimate of ADR-0005, for this page only:**
- Mastery counts as experience, about 600 points a game. Of an opponent we see 100 games, not all of them.
- If one champion has 60% or more of at least 30 games, their other champions with 20 games or fewer lose 6 more points. Such players fall further on other champions than most.

## How sure is it

- Range: value ± 8 × share, or ± 11 × share with fewer than 30 games of the player.
- Words instead of ranks: **worth a ban** (the whole range is above 0), **probably** (2 or more, range reaches 0), **gains little** (under 2; not listed). The words follow the whole number that is shown.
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

## Decision

A. Accepted with the mockup on 2026-12-28.
**Not verified:** how well the values fit real matches. The constants (600, 60%, 6 points, 8 and 11) are derived from [one study on learning a champion](https://winrate.gg/articles/how-many-games-to-learn-a-champion), [one on mastery](https://itero.gg/articles/mastery-a-statistical-summary) and an own simulation; they live in one place and can be changed.
