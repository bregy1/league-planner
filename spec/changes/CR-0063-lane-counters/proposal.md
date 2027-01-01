# CR-0063 Who wins the lane

- **Type:** change · **Status:** verified · **Opened:** 2026-12-31
- **Intent:** SCR-counter says who is ahead in the lane at 15 minutes, apart from who wins the game.

## Why

The boss, 2026-12-31: "Also lane counter should have its own thing. But only if we can actually get lane counters right!", and yes to the source metabot.gg (ADR-0011).

## Regression guards

- CNTR-005, CNTR-016: "What I can play" and "General counters" SHALL CONTINUE TO show the same numbers.
- CNTR-012: without the source the page SHALL CONTINUE TO work and say what is missing.
- ASK-001: nothing of this source SHALL get into the prompt for an AI.

## Impact

New: `src/sources/metabot.ts`, `src/core/laneCounters.ts`, `src/ui/counter/Lane.tsx`, a table for the numbers of each pair (migration 0025). Changed: `src/main/counterLoad.ts`, `src/ui/pages/CounterPick.tsx`, SCR-maths, both languages.

## Risks

- Before the page is built, the values are compared with the stored matches. If they do not fit, nothing is built, and the boss is told.
- The site can change its pages. Then the tab says "not available", and never shows a wrong number.

## Other spec updates

- `design/screens.md`: SCR-counter.
- `tech/decisions/ADR-0003`: metabot.gg is one more source.

## History

- 2026-12-31 opened and approved: the source was approved by the boss on 2026-12-31 (ADR-0011)
- 2027-01-01 verified
