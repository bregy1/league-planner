# CR-0083 Draft preparation in Face-off

- **Type:** change · **Status:** verified · **Opened:** 2027-01-01
- **Intent:** The questions of the draft move out of the draft page into an own part of Face-off, with room for notes.

## Why

The boss, 2027-01-01: "Mark the drafter as experimental, we probably will enhance it a bit more at some point. In the drafter remove the questions. That is actually more confusing and something which has to be added to the face off as new sub category 'draft preparation'. Would be also nice to be able to save notes and text in the draft preparation! Drafter itself looks nice and feels good otherwise! Also the graphic is really good."

The questions are something to go through before the match day. During the draft the advice beside the field says the same about the picks as they are.

## Scope

- Part "Draft preparation" of SCR-facts: the seven questions with their answers, an own answer to each, and one large field for notes.
- The draft page keeps everything else: field, advice, map, plan.
- **Out:** the notes beside the draft (a button leads to them), notes about one game only, pictures in notes.

## Regression guards

- DRAFT-012, DRAFT-014: the advice on the draft page SHALL CONTINUE TO be the same.
- DRAFT-008: the part "Facts" SHALL CONTINUE TO list what it lists.
- SCOUT-048: "Players" SHALL CONTINUE TO be the first part and the open one.
- MATCH-005.S1: a draft SHALL CONTINUE TO stay as it was entered.

## Other spec updates

- `design/screens.md`: SCR-facts has the part "Draft preparation"; SCR-match has no questions any more, the mark "Experimental", and a button to the preparation.
- `product/assumptions.md`: A-358.

## Impact

`src/ui/matches/` (Questions, Answers, asked, short, Draft, Head, RemoveGame), `src/ui/pages/Facts.tsx`, `src/ui/teams.ts`, `src/main/comparison.ts`, `src/core/fixture.ts`, `src/data/fixtures.ts`, a table of its own with migration 0026, `draft.css`, texts, maths topics that lead to the questions. Tests: `draft.spec.ts`, `comparison.spec.ts`, `draftQuestions.test.ts`, `fixture(s).test.ts`, `apart.test.ts`, `speed.spec.ts`, `maths.spec.ts`.

Stored answers of the boss in games: none (looked at on 2027-01-01, read only). The migration takes them along all the same.

## History

- 2027-01-01 opened and approved: the wish of the boss
- 2027-01-01 verified
