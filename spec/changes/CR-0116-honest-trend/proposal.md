# CR-0116 "Better" only where it holds

- **Type:** change · **Status:** verified · **Opened:** 2027-01-02
- **Intent:** "better" or "worse" for the last 30 games is only said where the next games confirm it.

## Why

Tested for the strengths in words (`notes/2027-01-02-strengths-in-words.md`): the one change that held in later games is more control wards. Of the others 12 to 45% had turned. The boss, 2026-12-29: "we prefer no recommandation instead of a bad one". Told to the boss before it was built.

## Affected

- MODIFIED STAT-040 (S8).

## Regression guards

- STAT-046.S7: the sentence about control wards SHALL CONTINUE TO add both numbers (test: `strengths.spec.ts`).

## Impact

- `src/core/strengths.ts`, `src/ui/strengths/First.tsx`, two texts less, one text of the maths.
- Tests: `strengths.test.ts`, `app/strengths.spec.ts`.

## History

- 2027-01-02 opened and approved: announced to the boss, who wants the work to go on
- 2027-01-02 verified
