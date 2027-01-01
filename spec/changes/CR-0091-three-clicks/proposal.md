# CR-0091 Three clicks at a heading

- **Type:** change · **Status:** verified · **Opened:** 2027-01-01
- **Intent:** Every sortable table sorts one way, then the other way, and with the third click not at all.

## Why

The boss, 2027-01-01: "for sortable tables, the logic is one click order one direction, second click order second direction, and third click disable ordering". Tables that begin as a ranking already did this; those that begin sorted by a column only went to and fro.

## Affected

SET-013.S1, SET-013.S6 (new), POOL-001.S5. In the code `SortHeading.tsx`, `MyChampions.tsx`, `Player.tsx`, `Compared.tsx`.

## Regression guards

- SET-013.S2: missing values SHALL CONTINUE TO stand last in both directions.
- STAT-043: a click on a measure in "Your champions compared" SHALL CONTINUE TO look at this measure.
- POOL-001.S5: sorting SHALL CONTINUE TO stay inside the groups.

## Impact

Found with a search for `useSorting` and `SortHeading`: 21 files use them, three of them keep their own state. Tests: `tables`, `pool`, `champion`, `counters`, `strengths`, `comparison`.

## History

- 2027-01-01 opened and approved: asked for by the boss
- 2027-01-01 verified
