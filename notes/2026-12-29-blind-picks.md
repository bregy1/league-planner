# Blind picks: research, 2026-12-29

The boss: "only safe as first pick" is bad phrasing. It should show the champions that can be blind picked. Source given by the boss: the channel MachineLoLing.

- [The math behind champion blindability](https://www.youtube.com/watch?v=3t5dEYyLua0)
- [The math behind who should pick first in draft](https://www.youtube.com/watch?v=j7tOMY-HAsk)

## The idea, in own words

- A champion can be blind picked when it hardly matters who stands on the other side. The measure is how far its matchups are spread, not its win rate.
- The strength of both champions is taken out of each matchup first. Our stored matchup values are that already (CNTR-003).
- With few games the spread looks larger than it is. The part that is only chance is known from the number of games and is taken off: true spread² = seen spread² − chance.
- Single counters must not be counted, because most matchups have far too few games. The part of the bell curve below −2 points is used instead.
- With the size of the opponent's champion pool this becomes a chance to be countered. The video estimates 7 champions for a mid laner, from mastery.
- It depends on the champion more than on the role. Champions with a small spread belong to the first picks, those with a large one to the last: they are also the best counter picks.
- Limits the author names: solo queue, players do not pick at random, the line at −2 points is a choice.

## Tried with our own stored numbers (OP.GG, Lolalytics)

- The method of the first video, calculated with our numbers, gives the same picture for the example champion of the video: one real counter, and nearly the same chance to meet it.
- Both sources agree with each other: correlation 0.95 for the spread, over 46 champions in their roles.
- Only about 3 of 100 stored lane matchups have 10,000 games or more. So the second method, with the bell curve, is the right one for us too.
- For part of the champions only the numbers of the own lane are loaded, so the chance over all five opponents is not complete yet.

## What the app does today (SCOUT-029.S3)

"Safe first" means: not 2 points or more behind any champion which the opponent of the role takes with 10% or more. This says nothing without an enemy team, and nothing about a champion they bring as a surprise.

## Proposal, not decided

1. Words: "Can be blind picked" for the filter, "blind pick" and "wait for their pick" at the champion.
2. Two numbers instead of one word: the chance to be countered in general, and against this opponent with the champions they really play.
3. The champions with a large spread are shown as counter picks, not as bad ones.
4. In the draft: which of our five should pick early.
5. It stays a remark and gives no points (as in ADR-0010), until it is tested.

## What we must not use

The terms of the author's [Pool Designer](https://pooldesigner.machineloling.com/terms.html) cover all their sites. Without written permission they forbid to copy the data, to build it into another product, and to test a model with it. So: no numbers and no class lists from there, only our own calculation with our own sources. The same goes for improving the seven champion lists (A-126) with their classes.
