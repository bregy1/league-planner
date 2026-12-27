# CR-0001 First start

- **Type:** baseline · **Status:** closed · **Opened:** 2026-12-27
- **Intent:** The app starts, takes a working Riot key and shows the state of its sources.

## Why

Slice 0 of the build order. The boss has a development key and asked where to put it. Everything after this needs the key, the data file and the frame of the app.

## Scope

- App window with first start, frame (sidebar, status bar), an empty overview and settings.
- Key check with Riot, encrypted storage.
- Data file with migrations, safe against damage.
- Test setup for logic and for the running app.

## Out of scope

- SET-003 and SET-004 (key expires, key changes): they need accounts and the update, so they are built in slice 1.
- Accounts and matches. Until slice 1 the overview only says that the key works and that accounts come next, and SET-002.S1 ends there. The status bar shows 0 stored matches.
- Installer (slice 6). The app is started from the project folder.

## Affected

- **Areas and IDs:** SET-001, SET-002, SET-005 to SET-008
- **Screens, NFRs, ADRs, journeys:** SCR-setup, SCR-shell, SCR-overview (empty), SCR-settings; NFR-PRIV-001, NFR-SEC-001, NFR-ACC-001, NFR-INTL-001; ADR-0001 to ADR-0003; J-01 step 1

## Impact

- **How scanned:** 2026-12-27; there is no code yet.

## Risks

- better-sqlite3 might not install without a compiler for this Electron version (ADR-0002). Checked first; the fallback is Node's built-in driver.
- The request used to test a key is confirmed only when the boss enters a real key.

## History

- 2026-12-27 drafted
- 2026-12-27 approved: the boss approved the requirements of slices 0 and 1 and the start of step 0
- 2026-12-27 in progress
- 2026-12-27 verified; to be closed once the boss has tried it with a real key
- 2026-12-27 closed (spec v0.1), after the boss tried it with a real key
