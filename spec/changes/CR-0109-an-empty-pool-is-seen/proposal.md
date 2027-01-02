# CR-0109 An empty pool is seen

- **Type:** change · **Status:** verified · **Opened:** 2027-01-02
- **Intent:** without a champion of mine in the lane, SCR-blind shows at the first look that the list holds all champions.

## Why

The boss, 2027-01-02: "The 'from my pool' in blind pick section can definitely be grayed out resp. inactive resp. empty shown more graphically, so it's clear the user is in the general champs".

## Affected

- MODIFIED CNTR-017 (CR-0057).

## Regression guards

- CNTR-017.S8: the keyboard SHALL CONTINUE TO reach the grey part and hear why.

## Impact

- `src/ui/pages/BlindPick.tsx`, `src/ui/blind.css`, texts in both languages; tests: `blind.spec`.

## History

- 2027-01-02 opened and approved: the boss asked for it
- 2027-01-02 verified
