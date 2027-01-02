# CR-0110 "Only my pool" stands beside the title

- **Type:** change · **Status:** verified · **Opened:** 2027-01-02
- **Intent:** the tick "Only my pool" of the lane counters is seen at once.

## Why

The boss, 2027-01-02: "In counter pick in 'lane into' the 'only my pool' is not good visible. Put it on the left after the title."

## Affected

- MODIFIED CNTR-019 (CR-0063).

## Regression guards

- CNTR-019.S1: the tick SHALL CONTINUE TO stay as it was left, and to be reached with the keyboard after the tabs.

## Impact

- `src/ui/{Tick.tsx,style.css}`, `src/ui/counter/Lane.tsx`, texts in both languages; tests: `counters.spec`.

## History

- 2027-01-02 opened and approved: the boss asked for it
- 2027-01-02 verified
