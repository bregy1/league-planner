# CR-0082 Our champions stand out in "Strong this patch"

- **Type:** change · **Status:** verified · **Opened:** 2027-01-01
- **Intent:** In the lists of all strong champions one look shows which of them we play.

## Why

The boss, 2027-01-01: "There is a checkbox for what we can play, which is good! But if not ticked make sure to highlight the ones we play properly, when all are shown." Until now only a small yellow name stood beside them.

## Regression guards

- SYN-012.S1, S2: order, rating and arrows SHALL CONTINUE TO be the same with and without the mark.

## Impact

`src/ui/synergies/Strong.tsx`, `synergies.css`, `strong.spec.ts`.

## History

- 2027-01-01 opened and approved: the wish of the boss
- 2027-01-01 verified
