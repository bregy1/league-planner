# CR-0070 A quiet status bar

- **Type:** change · **Status:** verified · **Opened:** 2027-01-01
- **Intent:** The status bar says only which sources do not work, and quietly what is being fetched; the details are one click away in the settings.

## Why

The boss, 2027-01-01: "On the footer, only show NOT working services, say "riot not working" and "all others okay". In settings the details can stay right, on click of that the settings open and show the error message and the infos", and: "just make sure user is informed about when it is fetching, a very subtle info".

With six sources and two of them failing the bar is two or three lines high today.

## Regression guards

- ACC-009.S2: the progress and the remaining time of a running load SHALL CONTINUE TO be visible on every page.
- ACC-011.S2, ACC-012, ACC-014.S5: waiting for Riot, matches that are not available and the gold at 15 minutes SHALL CONTINUE TO be told.
- SET-024: an update of the app that is ready SHALL CONTINUE TO be told in the status bar.
- NFR-ACC-001: a fault SHALL CONTINUE TO be told in text and not only by colour.

## Impact

`src/ui/Shell.tsx`, `src/ui/SyncStatus.tsx`, `src/ui/pages/Settings.tsx`, the texts in both languages, the state that the main process hands out, and every test that reads a source in the status bar. No migration.

## Other spec updates

- `design/screens.md`: SCR-shell, the status bar; SCR-settings is also reached from the line about the sources.
- `product/assumptions.md`: A-340, A-341.

## History

- 2027-01-01 opened and approved: the wording is the one of the boss
- 2027-01-01 verified
