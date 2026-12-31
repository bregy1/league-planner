# CR-0055 Lanes, win condition and synergies are explained as well

- **Type:** change
- **Status:** verified
- **Opened:** 2026-12-31
- **Intent:** The page "How it is calculated" gets the two topics that were built after it: lanes with the win condition, and synergies.

## Why

The boss, 2026-12-31: "I really like to have an overview how counters are calculated for example … Maybe we could tweak numbers based of that later … I will work with my friends then together to enhance this!" The lanes (CR-0038) and the synergies (CR-0049) are the two calculations with the most fixed numbers, and the page does not know them yet.

## Affected

- MODIFIED: SET-018

SET-019 stays as it is and holds for the new topics too.

## Regression guards

- SET-018: WHEN one of the five topics of today is chosen, THE SYSTEM SHALL CONTINUE TO show the same question, formula and example. (SET-018.S1, S2; test: `tests/logic/maths.test.ts`, `tests/app/maths.spec.ts`)
- SET-019: WHEN a fixed number changes in the code, THE SYSTEM SHALL CONTINUE TO show the changed one. (SET-019.S1; test: `tests/logic/maths.test.ts`)

## Impact

`src/core/maths.ts`, `src/ui/maths/Topic.tsx`, `src/ui/pages/Maths.tsx`, `en.maths.json`, `de.maths.json` and both tests. Nothing stored changes, nothing is loaded.

## Risks

- Seven topics have to fit into one row at 960 px.
- Must be built after CR-0038 and CR-0049 are on one branch, because it calls their functions.

## Open points

None.

## History

- 2026-12-31 opened and approved: the wish covers every calculation, and nothing here is hard to reverse
- 2026-12-31 verified
