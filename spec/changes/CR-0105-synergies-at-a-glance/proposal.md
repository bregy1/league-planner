# CR-0105 Synergies at a glance

- **Type:** change · **Status:** verified · **Opened:** 2027-01-02
- **Intent:** SCR-synergies shows at the first look whose champions are listed and how strong a champion is rated.

## Why

The boss, 2027-01-02: "the buttons for 'what we can play' and 'All champions' look exactly the same as the others. They should be a bit redesigned to be seen more clearly, could also change places", "in 'strong this patch' ideally they would also have the rating 'S' or 'A' or 'S+'".

## Affected

- MODIFIED SYN-002 (the switch), SYN-012 (CR-0082, the letters in place of the headings "OP" and "Strong").
- `product/assumptions.md`: A-438.

## Regression guards

- SYN-012.S1: each role SHALL CONTINUE TO have at least five champions, the best first.
- SYN-004.S4: "What we can play" SHALL CONTINUE TO hold for the answers as well.

## Impact

- `src/core/strong.ts`, `src/ui/synergies/{Strong,common}.tsx`, `src/ui/synergies.css`, texts in both languages; tests: strong, `synergies.spec`.

## History

- 2027-01-02 opened and approved: the boss asked for it
- 2027-01-02 verified
