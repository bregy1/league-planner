# CR-0121 "I want to …" in the docs

- **Type:** change · **Status:** verified · **Opened:** 2027-01-02
- **Intent:** somebody who knows what they want, but not where it is, finds the way in a few words and one click.

## Why

The boss, 2026-12-29: "For the final docs we will make, we organise it against use cases", and "Like this everyone knows where and how to begin". The list was to come at the very end, so that it describes what is really there. With the tournament games (CR-0120) everything planned for now is there, and four friends are about to open the app for the first time. "About" says what the app is for, the tutorials how to set it up, the maths how it calculates. What to click before a match day stands nowhere.

## Affected

- ADDED SET-036
- MODIFIED SET-032 (S1: which topic comes first)

## Other spec updates

- `design/screens.md`: SCR-docs, a first topic above the two sections.
- `product/features.md`, "Documentation": the table of the wishes is brought up to what the app can do now, and the lines that are built say so.
- `product/assumptions.md`: A-502 to A-504.

## Regression guards

- SET-018, SET-032: the topics of both sections SHALL CONTINUE TO be there, one at a time, and the one chosen last SHALL CONTINUE TO stay (test: `tests/app/docs.spec.ts`).
- SET-032.S6: "Why a key?" SHALL CONTINUE TO lead to the tutorial of the key (test: `tests/app/docs.spec.ts`).

## Impact

- `src/ui/pages/Docs.tsx`, `src/ui/docs/`, `src/ui/App.tsx` (the way to a page), texts. No core, no data.

## Risks

- The steps name buttons. When a button gets another name, its step must follow: they use the same text, so it does by itself (SET-036.S4).

## History

- 2027-01-02 opened and approved: on the list of the boss since 2026-12-29, who wants the work to go on
- 2027-01-02 verified
