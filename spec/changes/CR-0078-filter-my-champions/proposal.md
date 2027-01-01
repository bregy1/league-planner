# CR-0078 My champions can be filtered by name

- **Type:** baseline · **Status:** verified · **Opened:** 2027-01-01
- **Intent:** A small field above the list "My champions" narrows it by name.

## Why

The boss, 2027-01-01: "It is still a lot of champs and I need to do active edits. But no complicated search."

## Regression guards

- POOL-001.S3: without a text the parked champions SHALL CONTINUE TO be only a number until "Show" is chosen.
- POOL-002.S4: the scale of the ranges SHALL CONTINUE TO be the same whatever is listed.

## Impact

`src/ui/MyChampions.tsx`, `src/ui/style.css`, the texts. No migration.

## Other spec updates

- `design/screens.md`: SCR-pool.

## History

- 2027-01-01 opened and approved: the wish of the boss
- 2027-01-01 verified
