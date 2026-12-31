# CR-0046 How it is calculated

- **Type:** change · **Status:** verified · **Opened:** 2026-12-31
- **Intent:** The app explains its own maths, so that the five can judge it and improve it together.

## Why

The boss, 2026-12-31: "The docs we create should be integrated into the app itself. So I really like to have an overview how counters are calculated for example. It has to be well structured, not bloated, but still with detail … Maybe we could tweak numbers based of that later right. I will work with my friends then together to enhance this!" The roadmap puts it after the champion labels, which are there now.

## What changes

1. In the group "Library" of the area Team stands a second page, "How it is calculated".
2. Five topics: champion pool, counters, blind picks, bans, pick advice. One at a time, each about one screen.
3. Each topic: the question it answers, the formula in words, one worked example step by step, the fixed numbers with how sure each of them is, and what the number does not know.
4. The example is worked out by the app with the same functions as everywhere else, so the page can never say something else than the app does.

## Out of scope

- Changing the fixed numbers (later, with the shared database everybody has the same ones)
- How to use the app, by use cases (at the very end)
- A link from every number to its topic (with the use cases)
- Lanes and win condition, synergies: they get their topic when they are tried out

## Affected

- **IDs:** ADDED SET-018, SET-019
- **Screens:** SCR-maths (new), sidebar

## Regression guards

- SET-012: every page SHALL CONTINUE TO have a symbol and a colour of its own, the same in the sidebar and at the top.
- DRAFT-012, DRAFT-013, CNTR-007, POOL-001: the results SHALL CONTINUE TO be the same; only the place of a fixed number may change.

## Impact

New page in `src/ui/pages`, `src/ui/Shell.tsx`, new texts in both languages, names for fixed numbers in `src/core`. Built after CR-0026 and CR-0042, which change these numbers.

## Risks

- A text that nobody reads. So: short, one example, no page longer than one screen in a window of 1366 x 768.

## Other spec updates

- `design/screens.md`: SCR-maths. `product/features.md`: section "Inside the app".

## History

- 2026-12-31 opened and approved: the boss described it, and the night's order was "just keep on working, also with next steps"
- 2026-12-31 verified
