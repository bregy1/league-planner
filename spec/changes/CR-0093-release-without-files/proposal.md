# CR-0093 A release without its files

- **Type:** change · **Status:** verified · **Opened:** 2027-01-01
- **Intent:** When a new version is published but its files are not there yet, "Check now" says so.

## Why

The first release was published without the three files. The app said "Check your connection", which was wrong: the connection was fine. The same happens to everybody who looks while the files are still being uploaded.

## Affected

SET-024: scenario S8 is new, the rest stays as in CR-0065.

## Regression guards

- SET-024.S4: without a connection, "Check now" SHALL CONTINUE TO name the connection, and a look by itself SHALL CONTINUE TO say nothing. (`update.test.ts`, `update.spec.ts`)
- SET-024.S1: once the files are there, the version SHALL CONTINUE TO be loaded and offered.

## Impact

`src/main/update.ts`, `src/ui/Updates.tsx`, one text in both languages, `update.test.ts`, `update.spec.ts`. Found by the tag SET-024.

## History

- 2027-01-01 opened and approved: the boss met the wrong message and asked for the cause
- 2027-01-01 verified
