# CR-0054 The best blind pick is the one with the best total

- **Type:** change
- **Status:** verified
- **Opened:** 2026-12-31
- **Intent:** The page "Blind pick" names the champion with the highest total that is not a "wait", instead of the one that is countered least.

## Why

Tried with a copy of real data on 2026-12-31. Somebody with 362 games and 60% won on one champion (41% countered, total 50.4%) was told to blind another one with 73 games (28% countered, total 48.7%), because the verdict was looked at before the total. The total already contains how far a counter sets a champion back ("Picked blind" is the win rate against the best answer of seven), so the risk was counted twice.

## Affected

- MODIFIED: CNTR-017 (S3, S4, S5)

## Regression guards

- CNTR-017: WHEN a champion is 65% or more countered, THE SYSTEM SHALL CONTINUE TO call it "wait" and never recommend it as a blind pick. (CNTR-017.S5; test: `tests/logic/blindPick.test.ts`)
- CNTR-017: WHEN a champion is 2 points or more behind into their picks together, THE SYSTEM SHALL CONTINUE TO not recommend it. (CNTR-017.S4; test: `tests/logic/blindPick.test.ts`)
- DRAFT-018: WHEN the draft names the lane to pick blind, THE SYSTEM SHALL CONTINUE TO go by how often the champions are countered. (test: `tests/logic/advice.test.ts`)

## Impact

Found by searching for `isGoodBlind`, `losesLeast` and `CNTR-017`: `src/core/blindPick.ts`, `src/ui/pages/BlindPick.tsx`, one text in English and German, `tests/logic/blindPick.test.ts`, `tests/app/blind.spec.ts`. No stored data changes.

## Other spec updates

- `product/assumptions.md`: A-173 is adjusted, A-273 is new.

## Open points

None. Reported to the boss, who can turn it back.

## History

- 2026-12-31 opened and approved under the standing permission of the boss for small, reversible choices
- 2026-12-31 verified
