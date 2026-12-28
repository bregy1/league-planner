# CR-0005 Choose where the data is stored

- **Type:** baseline · **Status:** closed · **Opened:** 2026-12-28
- **Intent:** The player decides in which folder the app keeps its data, and takes the data along.

## Why

The boss asked for it while trying slice 3: "make the storage directory configurable, including the option to move files if I change it". It was planned for slice 7 and comes earlier.

## Scope

- SET-009, SET-010 and SET-011.

## Out of scope

- Export, import and automatic backups; they stay in slice 7.
- Moving the Riot key (A-45).

## Regression guards

- SET-007: WHEN the app is started while it is already running, THE SYSTEM SHALL CONTINUE TO bring the open window to the front. (SET-007.S1; test: `tests/app/first-start.spec.ts`)
- SET-008: IF the stored data cannot be opened, THEN THE SYSTEM SHALL CONTINUE TO say so and leave it unchanged. (SET-008.S1, S2; test: `tests/app/first-start.spec.ts`)
- NFR-SEC-001: THE SYSTEM SHALL CONTINUE TO keep the key encrypted and out of the data file. (test: `tests/app/first-start.spec.ts`)
- NFR-OFFL-001: THE SYSTEM SHALL CONTINUE TO show stored data and pictures without internet. (test: `tests/app/accounts.spec.ts`)

## Impact

- `src/main/main.ts` opens the data once at the start today; it must be able to close it and open it elsewhere while the window stays open.
- New: `src/main/storage.ts`, a dialog, a box in the settings, two buttons on the message about data problems.
- Riot's limits are counted across the change, so that it never causes too many requests.

## Risks

- Loss of data. Answer: the old files are deleted last, after a comparison, and only files the app has made.

## Open points

None.

## History

- 2026-12-28 opened and approved: the boss asked for exactly this; small choices recorded as A-44 to A-46
- 2026-12-28 verified: see the log in `tasks.md`; the review added A-47. Not tried with a real network or USB drive
- 2026-12-28 closed (spec v2.1)
