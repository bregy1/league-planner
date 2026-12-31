# CR-0029 General counters beside my own

- **Type:** change · **Status:** verified · **Opened:** 2026-12-31
- **Intent:** The counter pick also answers what beats a champion in general, with champions the player does not play.

## Why

The boss, 2026-12-31: "The main feature sticks to be 'what can I play'. But it would still be nice to be shown also champs I don't play … Or even better, do 2 tabs, so the 'I can play' tab, and the 'what is general counter'. Also lane counter should have its own thing. But only if we can actually get lane counters right!"

## What changes

1. SCR-counter gets two tabs once an enemy is chosen: "What I can play" as before, and "General counters" with every champion of the role.
2. The numbers for the second tab are those of the enemy itself, seen from the other side. They are loaded when the tab is opened: one question for each source, by the same rules as the others.

Counters in the lane are not part of this change. They wait for the answer whether real numbers exist (gold after 15 minutes for each pair).

## Affected

- **IDs:** ADDED CNTR-016 · MODIFIED CNTR-001
- **Screens:** SCR-counter

## Regression guards

- CNTR-005, CNTR-013: the first tab SHALL CONTINUE TO show the same rows and numbers.
- CNTR-006.S5: the page SHALL CONTINUE TO stay as it was left, with the tab.
- CNTR-002: a source SHALL CONTINUE TO be asked for the same champion only after 3 days or for a new patch.
- NFR-PERF-001: the page SHALL CONTINUE TO open in 200 ms.

## Risks

- ADR-0003 allows to load the champions of the pool and of the own team. One more champion for each enemy the player opens in this tab is added, which is what the request of the boss needs. It stays at one question for each source, at most every 3 days.

## Other spec updates

- `design/screens.md`: SCR-counter, state "general counters".
- `product/assumptions.md`: A-151, A-152.

## History

- 2026-12-31 opened; the request of the boss is the approval
- 2026-12-31 verified
