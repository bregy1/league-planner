# CR-0065 Installer and updates

- **Type:** change · **Status:** in-progress · **Opened:** 2026-12-31
- **Intent:** A friend installs the app with one file, and gets every later version by itself.

## Why

The boss, 2026-12-31: "Installer sure, but where does it get updates from? So I distribute the .exe just via some other channel." Decision: ADR-0013.

## Regression guards

- The data folder SHALL CONTINUE TO be the one in use today, with the installed app as with `npm start`.
- SET-009 to SET-011: moving the data folder SHALL CONTINUE TO work.
- NFR-PRIV-001: only GitHub is added to the addresses the app asks, and only for the version.

## Impact

`package.json` (electron-builder, electron-updater), `electron-builder.yml` (new), `src/main/update.ts` (new), `src/main/storage.ts`, `src/ui/StatusBar.tsx`, `src/ui/pages/Settings.tsx`, both languages, `README.md` with the steps to publish a version.

## Risks

- Without a certificate Windows warns at the first start, and Smart App Control blocks it. To check on the PC of each friend.
- Who controls the GitHub account can run programs on all five PCs: two-factor login.
- An installed older version cannot open data that a newer development version has converted: a release after each conversion.

## Other spec updates

- `product/nfr.md`: NFR-PRIV-001 names GitHub.
- `design/screens.md`: SCR-settings, SCR-shell.

## History

- 2026-12-31 opened and approved: asked for by the boss in the feedback after trying the app
- 2027-01-01 built and tested; the real installation is still to be tried by the boss
