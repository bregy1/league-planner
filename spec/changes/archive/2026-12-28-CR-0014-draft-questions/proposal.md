# CR-0014 Overview with facts, Draft with questions

- **Type:** baseline, with changes · **Status:** closed · **Opened:** 2026-12-28
- **Intent:** The player reads what stands out about the next match and gets answers to the questions of a draft.

## Why

The boss, after trying the comparison on 2026-12-28: "what i am missing is like a bit more questions to ask", and: "a general fact list i can just read through … So this list with the random helpful facts is the overview, and the rest goes into draft section". Mockup `design/mockups/draft.html` shown the same day; the boss: "lets focus on building core feature first".

## Affected

- **IDs:** IN SCOPE DRAFT-001 to DRAFT-008 · MODIFIED SCOUT-012, SCOUT-016, SCOUT-019
- **Screens:** SCR-facts (new, "Overview"); SCR-comparison is called "Draft": questions above the board in place of the strip with the bans, the answer in place of the details

## Regression guards

- SCOUT-012 to SCOUT-018, SCOUT-020: shares, ban values, answers, "gone" and substitutes SHALL CONTINUE TO be the same numbers. (tests: `tests/logic/compare.test.ts`, `tests/app/comparison.spec.ts`)
- NFR-PERF-001: a click SHALL CONTINUE TO be answered within 200 ms, on both pages. (test: `tests/app/speed.spec.ts`)
- NFR-PRIV-001: no new source and no new request. (test: `tests/app/`)

## Impact

- **Code:** new `src/core/draft.ts`, `src/core/facts.ts`, `src/ui/pages/Facts.tsx`, `src/ui/comparison/`; changed `src/core/compare.ts`, `src/core/team.ts`, `src/main/comparison.ts`, `src/data/store.ts` (one query), `src/ui/pages/Comparison.tsx`, `src/ui/Shell.tsx`
- **Data:** none; everything comes from games that are stored already.

## Different from the mockup

- "Help from the other roles" shows own games instead of public matchups, because the sources are asked for lane opponents only (A-94).

## Other spec updates

- `design/screens.md`: SCR-facts; SCR-comparison. `design/direction.md`: pages of the area Team.
- `product/features.md`: SCOUT and DRAFT. `product/assumptions.md`: A-94 to A-96.

## Order of closing

After CR-0011, CR-0012 and CR-0013.

## History

- 2026-12-28 opened and approved: mockup accepted by the boss
- 2026-12-28 two independent reviews: DRAFT-003 to DRAFT-005, DRAFT-007 and DRAFT-008 made more exact, SCOUT-012.S4 ("new") corrected; no change of intent
- 2026-12-28 verified: built, reviewed by two agents, their points repaired
- 2026-12-28 closed (spec v8.0)
