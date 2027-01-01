# CR-0074 Strengths from 20 games on, and every champion on request

- **Type:** change · **Status:** verified · **Opened:** 2027-01-01
- **Intent:** The page "Strengths" judges from 20 games on, solo kills from 40, and its table of champions can show those with fewer games too.

## Why

The boss, 2027-01-01, about the table of champions: "for solo kills, there is "no champions with 40 games yet", I like that to be toggled so "show all anyways", and make the threshold 20 games."

Checked before on the stored matches: see STAT-040 in the delta. For solo kills alone it is less sure, 68% of 31 statements from 20 games against 81% of 16 from 40, so the boss decided: "stick 40 with solo kills, but as said with the option to use everything anyways".

## Regression guards

- STAT-040.S3: the other three conditions of a verdict SHALL CONTINUE TO hold: the distance, its uncertainty, and won and lost games alike.
- STAT-044: "Ganked and solo killed" SHALL CONTINUE TO judge from 40 games on, because nobody has measured how sure it is with fewer.
- STAT-042: the opponents SHALL CONTINUE TO count from five games on.

## Impact

`src/core/strengths.ts` (one limit of 20 games for a role and for a champion; solo kills and "Ganked and solo killed" keep 40 of their own), `src/ui/strengths/Compared.tsx` and `Measures.tsx`, `src/ui/pages/Strengths.tsx` (the choice), the texts of this page in both languages, the page "Maths". No migration.

## Other spec updates

- `design/screens.md`: SCR-strengths, the limit and the choice.
- `notes/2026-12-31-strengths.md`: the check of 2027-01-01.

## History

- 2027-01-01 opened and approved: the wish of the boss
- 2027-01-01 verified
