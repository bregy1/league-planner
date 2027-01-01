# CR-0072 Made by bregy

- **Type:** change · **Status:** verified · **Opened:** 2027-01-01
- **Intent:** The app says who made it, with a small joke that only the friends of its maker see.

## Why

The boss, 2027-01-01: "somewhere in the app to be seeable that "bregy" created this whole thing", with a button "Do you know bregy?" as "a small joke for my good friends", and then: "show that only to selected friends, hardcoded in the app. Basically the members of my current own team".

## Regression guards

- SET-006: the notice about Riot Games SHALL CONTINUE TO be visible in full in the settings.
- The repository is public and holds no real names: the friends are in the code as fingerprints only.

## Impact

`src/ui/pages/Settings.tsx`, `src/main/friends.ts` (new), one question from the page to the main process, the texts in both languages. No migration, nothing is stored or sent.

## Other spec updates

- `design/screens.md`: SCR-settings ends with the line about the maker.
- `product/assumptions.md`: A-348.

## History

- 2027-01-01 opened and approved: the wish of the boss, with an answer worded by Claude
- 2027-01-01 verified
