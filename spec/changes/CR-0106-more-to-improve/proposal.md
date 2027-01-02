# CR-0106 More to improve

- **Type:** change · **Status:** verified · **Opened:** 2027-01-02
- **Intent:** SCR-strengths says more about what to improve than about what goes well, with two new measures: objectives the team takes without the player, and wards placed.

## Why

The boss, 2027-01-02: "strengths! I like actually more weaknesses than strength, idea is to see something to be improved. Like: Dies a lot to ganks; Bad vision score; Dies solo a lot; If team always fights without him before drakes can say need better macro."

What of it holds was tested first on the stored games (`notes/2027-01-02-strengths-in-words.md`). Two new measures do. Ganks, solo deaths as a share of the deaths, and fights without the player do not: what one half of the games said was too rarely there in the other half.

## Scope

ADDED STAT-047. MODIFIED STAT-040, STAT-041, STAT-046.

## Out of scope

- Ganked, solo killed and fights without the player as sentences, because they did not hold.
- Which kind of objective is missed: with so few of each kind it is luck.
- Objectives that the own team gives up: nobody can say from the numbers who was missing there.

## Other spec updates

- `product/assumptions.md`: A-440 to A-444.
- `design/screens.md`: SCR-strengths, the box in words and the lowest point.
- `tech/architecture.md`: what `match_measure` keeps.
- The docs in the app: the rule of the sentences, "Probably" and the usual share of the objectives in the topic Strengths.

## Regression guards

- STAT-040: the verdicts of the ten earlier measures SHALL CONTINUE TO be the same.
- STAT-046: about solo kills there SHALL CONTINUE TO be a sentence only from 40 games on.
- SCOUT-050: the table of the team SHALL CONTINUE TO be readable in a window of 960 px.
- TEAM-004: a shared match SHALL CONTINUE TO name nobody.

## Impact

- `src/core/{strengths,statements,maths,aiData}.ts`, `src/data/{schema,strengths}.ts`, `src/data/shared/forms.ts`, migration 0032, `src/ui/strengths/`, `src/ui/strengths.css`, `src/ui/maths/Topic.tsx`, texts in both languages.
- Every stored match is measured once more, in the background and in small steps.

## History

- 2027-01-02 opened and approved: the boss asked for it
- 2027-01-02 verified
