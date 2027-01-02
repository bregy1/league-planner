# CR-0102 Strengths in words

- **Type:** change · **Status:** verified · **Opened:** 2027-01-02
- **Intent:** SCR-strengths says in sentences what the games clearly show, with a tip for each.

## Why

The boss, 2027-01-02: "It gives nice overview, but ideally it had a section with actual statements, in text. Like, you get more solokilled than enemy midlaner, get some insights and actual tips. Add your own insights."

Which sentences hold was tested first on the stored games (`notes/2027-01-02-strengths-in-words.md`). Leads that are thrown, tilt, sessions, sides, opponents by kind and nearly all trends turned out to be luck, so there is no sentence about them.

## Scope

ADDED STAT-046.

## Out of scope

- How often a player uses Teleport: it held in the test, but only for two players, and it needs a number that the app does not keep yet.
- In which minutes the CS is lost: it needs the course of 40 games, which most players do not have.
- What to do against an enemy player with such a weakness.

## Other spec updates

- `product/assumptions.md`: A-426 to A-430.
- `design/screens.md`: SCR-strengths has the box in words above the table.
- The docs in the app: the rule of the sentences in the topic Strengths.

## Regression guards

- STAT-040: the verdicts of the table SHALL CONTINUE TO follow their own rule, from 20 games on.
- STAT-041: "Work on this first" SHALL CONTINUE TO name up to three weaknesses of the table.

## Impact

- New: `src/core/statements.ts`, `src/ui/strengths/InWords.tsx`. Changed: `src/core/{strengths,types,maths}.ts`, `src/main/{strengths,service}.ts`, `src/ui/pages/{Strengths,Profile}.tsx`, `src/ui/strengths.css`, texts in both languages.

## History

- 2027-01-02 opened and approved: the boss asked for it
- 2027-01-02 verified
