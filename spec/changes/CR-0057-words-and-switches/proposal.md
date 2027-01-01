# CR-0057 Small things after trying the app

- **Type:** change · **Status:** verified · **Opened:** 2026-12-31
- **Intent:** Names, order and hints say at once what a page shows, and the player knows where the data is.

## Why

The boss went through the app on 2026-12-31. Notes: `notes/2026-12-31-feedback-app.md`.

## Regression guards

- CNTR-013: the three choices SHALL CONTINUE TO calculate exactly as before; only their names change.
- ASK-001: the copied text SHALL CONTINUE TO be the one that is shown.
- SET-009 to SET-011: changing the data folder SHALL CONTINUE TO work as before.

## Impact

`src/ui/OwnResults.tsx`, `src/ui/pages/CounterPick.tsx`, `BlindPick.tsx`, `Facts.tsx`, `Labels.tsx`, `Settings.tsx`, `Setup.tsx`, `src/ui/NoNumbers.tsx`, `src/ui/Shell.tsx`, `src/ui/teams.ts`, `src/ui/ask/Ask.tsx`, one setting in the data file, both languages.

## Other spec updates

- `design/screens.md`: SCR-maths is called "Maths"; SCR-statistics can be hidden; SCR-setup, SCR-settings and SCR-overview (empty) say where the data is; SCR-facts begins with "Players".

## History

- 2026-12-31 opened and approved: asked for by the boss in the feedback after trying the app
- 2027-01-01 verified
