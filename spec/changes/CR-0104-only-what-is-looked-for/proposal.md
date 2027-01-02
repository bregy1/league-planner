# CR-0104 Face-off shows only the champions that are looked for

- **Type:** change · **Status:** approved · **Opened:** 2027-01-02
- **Intent:** the filters of the part "Players" show only the champions for which they hold.

## Why

The boss, 2027-01-02: "the filters are good, but instead of highlighting it literally only shows those", "if high mastery is shown, champs don't show up since they weren't played recently. But it is good to know."

## Affected

- MODIFIED SCOUT-012 (CR-0023).
- `product/assumptions.md`: A-436.

## Regression guards

- SCOUT-012.S12: without a filter the list SHALL CONTINUE TO have the played champions of the role and those without any ranked game.
- SCOUT-012.S14: a champion known by mastery only SHALL CONTINUE TO have no part in any number or advice.

## Impact

- `src/core/{team,compare,draft}.ts`, `src/ui/comparison/{Half,Use,Ten,marks}.tsx`, `src/ui/comparison.css`, `src/ui/pages/{Facts,Player}.tsx`, texts in both languages; tests: compare, openPlayers, `comparison.spec`, `analysis.spec`, `access.spec`.

## History

- 2027-01-02 opened and approved: the boss asked for it
