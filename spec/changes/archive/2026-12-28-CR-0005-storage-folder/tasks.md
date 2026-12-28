# Tasks — CR-0005 Choose where the data is stored

> Derived from `proposal.md` and `delta.md` on 2026-12-28. Disposable: behaviour changes only in the spec, never here. A ticked box is a claim; `/spec-verify` decides what is done.

**Scope:** SET-009 to SET-011 · **Waves:** 3 · **Specialists:** manager, code-reviewer

## Wave 1

- [x] **CR-0005.T01 [SET-009, SET-010, SET-011]** Remember the folder, copy, compare, delete; close and open the data while the app runs
  - **Covers:** SET-009.S2, S6, SET-010.S2, S4, S5, SET-011.S1
  - **Touches:** `src/main/`, `src/data/store.ts`, `src/core/types.ts`, `tests/logic/`
  - **Depends on:** —

## Wave 2

- [x] **CR-0005.T02 [SET-009, SET-010, SET-011]** Box in the settings, dialog, buttons on the message about missing data
  - **Covers:** the visible part of all scenarios
  - **Touches:** `src/ui/`, `tests/app/`
  - **Depends on:** CR-0005.T01

## Wave 3

- [x] **CR-0005.T03** Independent review, above all of everything that deletes
  - **Specialist:** code-reviewer
  - **Depends on:** CR-0005.T02
- [x] **CR-0005.T04** `/spec-verify CR-0005`
  - **Depends on:** CR-0005.T03

## Fix tasks (from /spec-verify)

## Verify log
- 2026-12-28 02:07 · converged · missing 0 · partial 0 · contradicts 0 · unrequested 0 · lint 0 · tests 209/209 (153 logic, 55 app, 1 speed) · HEAD a7d6d57 clean
