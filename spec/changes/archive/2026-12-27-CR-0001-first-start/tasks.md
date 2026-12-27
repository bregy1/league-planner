# Tasks — CR-0001 First start

> Derived from `proposal.md` and `delta.md` by `/spec-plan` on 2026-12-27. Disposable: behaviour changes only in the spec, never here. A ticked box is a claim; `/spec-verify` decides what is done.

**Scope:** SET-001, SET-002, SET-005 to SET-008, NFR-PRIV-001, NFR-SEC-001, NFR-ACC-001, NFR-INTL-001 · **Waves:** 5 · **Specialists:** manager, code-reviewer
**Risks:** database driver for this Electron version; key test request unconfirmed until a real key is used
**Staffing:** the slice is small and every part touches the next one, so the manager builds it and `code-reviewer` checks it independently.

## Wave 1

- [x] **CR-0001.T01 [ADR-0001, ADR-0002]** Project setup
  - **Goal:** the empty app builds, starts and can be tested; the database driver works inside Electron.
  - **Touches:** `package.json`, `vite.*.config.ts`, `tsconfig.json`, `playwright.config.ts`
  - **Depends on:** —
  - **Done when:** *Commands* in `CLAUDE.md` is filled; a query runs inside Electron without a compiler
  - **Result:** 2026-12-27 · better-sqlite3 13.2 works in Electron 45.8.2 without a compiler · manager

## Wave 2

- [x] **CR-0001.T02 [SET-008]** Data file
  - **Covers:** SET-008.S1, SET-008.S2
  - **Touches:** `src/data/`, `drizzle/`
  - **Depends on:** CR-0001.T01
  - **Result:** 2026-12-27 · 6 tests for the data file passed · manager
  - **Deviation:** a third message `data.blocked` for a file that cannot be written; SET-008 asks to say so whenever the data cannot be opened
- [x] **CR-0001.T03 [SET-002, NFR-SEC-001, NFR-PRIV-001]** Key check, key storage, sources
  - **Covers:** SET-002.S1 to S4, NFR-SEC-001.S1 to S3, NFR-PRIV-001.S1
  - **Touches:** `src/core/`, `src/sources/`, `src/main/`
  - **Depends on:** CR-0001.T01
  - **Result:** 2026-12-27 · real Riot rejects an invented key as expected; a real key is still to be tried by the boss · manager
  - **Deviation:** `setup.key.notStored` when an accepted key cannot be saved (NFR-SEC-001: never without encryption); a rejected key does not count as a failing source (A-23)

## Wave 3

- [x] **CR-0001.T04 [SET-001, SET-005, SET-006, SET-007, NFR-ACC-001, NFR-INTL-001]** Screens
  - **Covers:** SET-001.S1 to S3, SET-005.S1 to S3, SET-006.S1, SET-007.S1, NFR-ACC-001.S1 to S3, NFR-INTL-001.S1 to S2
  - **Touches:** `src/ui/`, `src/main/main.ts`
  - **Depends on:** CR-0001.T02, CR-0001.T03
  - **Result:** 2026-12-27 · 17 tests in the running app passed · manager

## Wave 4

- [x] **CR-0001.T05** Independent review of the code against the requirements
  - **Specialist:** code-reviewer
  - **Depends on:** CR-0001.T04
  - **Result:** 2026-12-27 · 1 must fix, 6 should fix, 4 minor; all fixed with tests except the rejected-key question (A-23)

## Wave 5 (final)

- [x] **CR-0001.T06 [all in-scope IDs]** Verify
  - **Specialist:** manager
  - **Depends on:** all other tasks, including fix rounds
  - **Done when:** `/spec-verify CR-0001` reports `converged`

## Fix tasks (from /spec-verify)

## Verify log

- 2026-12-27 05:26 · converged · missing 0 · partial 0 · contradicts 0 · unrequested 0 · lint 0 · tests 44/44 · no commit yet +uncommitted · not covered: a real Riot key
