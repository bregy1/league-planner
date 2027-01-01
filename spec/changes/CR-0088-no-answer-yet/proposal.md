# CR-0088 Whom can I not answer?

- **Type:** change · **Status:** verified · **Opened:** 2027-01-01
- **Intent:** The champion pool says for each lane which opponents none of my champions is good into, and who would close the gap.

## Why

The boss, 2027-01-01: "test all midlaners, and see if i have counters for each of them in my pool, if i am missing counters for certain champs i probably can have a recommended addition based on counter! so we do that for every lane". And: "we can find out the archetypes by checking the counters in general, and then combine the champ labels to recommend matching champs with those labels, or even the counter list."

## Tried first

With a copy of real data (`notes/2027-01-01-missing-types.md`, "Tried"): 42 mid laners, 13 champions with 10 games or more. Five opponents without an answer, 11% of the games. What beats them is melee, mobile, AD, 2 to 2.5 times as often as the lane in general. That is what the player had named as missing beforehand.

## Scope

POOL-014 to POOL-016. A new label "Anti-dive", and two corrections of labels. POOL-008 stays as it is.

## Regression guards

- POOL-008: the suggestions from own games SHALL CONTINUE TO be there.
- CNTR-001, CNTR-002, CNTR-018: the public sources SHALL CONTINUE TO be asked one at a time and seldom.
- SCOUT-039: what was changed by hand on a label SHALL CONTINUE TO hold.
- NFR-PERF-001: SCR-pool SHALL CONTINUE TO answer within 200 ms.

## Impact

New: `src/core/gaps.ts`, `src/ui/Gaps.tsx`. Changed: `service.ts`, `counterLoad.ts` (one more wish of a page), `Pool.tsx`, `labels.ts`, `kits.ts`, the pages "Maths" and "Docs".

## History

- 2027-01-01 opened and approved: asked for by the boss, who answered yes to public win rates, "play more of it", and the labels
- 2027-01-01 verified
