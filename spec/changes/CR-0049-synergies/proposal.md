# CR-0049 Synergies, a section of its own

- **Type:** baseline · **Status:** verified · **Opened:** 2026-12-31
- **Intent:** The page "Synergies" shows which champions go together, what answers a pair, which labels belong together, and who of us plays well with whom.

## Why

The boss, 2026-12-31: "I want a whole 'synergies' section, one like 'teams' or 'matches'. We want a general synergy feature, to use and whatever. And then we like the synergies to be used in matches."

Preview: `design/mockups/synergies.html`. What the numbers can say and what not: `notes/2026-12-31-synergies-tested.md`.

## Scope

SYN-001 to SYN-005, SYN-007, SYN-008.

## Out of scope

- The draft: SYN-010 and SYN-011 are the next slice
- SYN-006 and SYN-009, which are for later
- Pairs of enemy champions that none of us plays: ADR-0003 allows only our own, the boss has to decide

## Regression guards

- DRAFT-012, DRAFT-013: the advice in the draft SHALL CONTINUE TO be the same; this slice adds nothing to it.
- CNTR-012: the counters SHALL CONTINUE TO be loaded first; the pairs wait for them.
- NFR-PERF-001: the numbers SHALL CONTINUE TO follow a click within 200 ms.

## Risks

- OP.GG has only the ten most played partners in an answer. Rare pairs stay unknown, and the page says so.
- Up to 220 requests for each patch: eight champions for each of five players and fifteen of the pool, four each, fewer where they overlap. One at a time with a pause, so about ten minutes in the background.

## Other spec updates

- `design/screens.md`: SCR-synergies. `tech/architecture.md`: the table `synergy_stat` is used from now on. `features.md`: SYN.

## History

- 2026-12-31 opened and approved: the boss described the section in detail and wants the work to go on overnight; they look at it in the running app
- 2026-12-31 verified
