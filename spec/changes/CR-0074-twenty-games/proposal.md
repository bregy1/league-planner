# CR-0074 Strengths from 20 games on, and every champion on request

- **Type:** change · **Status:** approved · **Opened:** 2027-01-01
- **Intent:** The page "Strengths" judges from 20 games on, and its table of champions can show those with fewer games too.

## Why

The boss, 2027-01-01, about the table of champions: "for solo kills, there is "no champions with 40 games yet", I like that to be toggled so "show all anyways", and make the threshold 20 games."

Checked before on the stored matches: see STAT-040 in the delta. For solo kills alone it is less sure, 68% of 31 statements from 20 games against 81% of 16 from 40.

## Regression guards

- STAT-040.S3: the other three conditions of a verdict SHALL CONTINUE TO hold: the distance, its uncertainty, and won and lost games alike.
- STAT-042: the opponents SHALL CONTINUE TO count from five games on.

## Impact

`src/core/strengths.ts` (the two limits become one), `src/ui/strengths/Compared.tsx`, the texts of this page in both languages, the page "Maths". No migration.

## Other spec updates

- `design/screens.md`: SCR-strengths, the limit and the choice.
- `notes/2026-12-31-strengths.md`: the check of 2027-01-01.

## History

- 2027-01-01 opened and approved: the wish of the boss
