# Tasks — CR-0002 My accounts, one picture

> Derived from `proposal.md` and `delta.md` by `/spec-plan` on 2026-12-27. Disposable: behaviour changes only in the spec, never here. A ticked box is a claim; `/spec-verify` decides what is done.

**Scope:** SET-003, SET-004, ACC-001 to ACC-013, STAT-001 to STAT-006, NFR-PERF-001, NFR-OFFL-001 · **Waves:** 5 · **Specialists:** manager, code-reviewer
**Risks:** Riot's real answers; speed with 5,000 matches
**Staffing:** queue, storage and screens share one data model, so the manager builds them in order; `code-reviewer` checks independently.

## Wave 1

- [x] **CR-0002.T01 [STAT-001 to STAT-004, ACC-013]** Rules, tables and queries
  - **Covers:** STAT-001 to STAT-004, ACC-002.S3, ACC-013.S1, S2
  - **Touches:** `src/core/`, `src/data/`, `drizzle/`
  - **Depends on:** —
  - **Result:** 2026-12-27 · rules, tables and queries tested without the app · manager

## Wave 2

- [x] **CR-0002.T02 [ACC-008 to ACC-012, SET-003, SET-004]** Riot requests, limits and update queue
  - **Covers:** ACC-008 to ACC-012, SET-003, SET-004
  - **Touches:** `src/sources/`, `src/main/sync.ts`, `src/main/service.ts`
  - **Depends on:** CR-0002.T01
  - **Result:** 2026-12-27 · tested against a strict stand-in for Riot that refuses every request over the limit; no request was refused for that reason · manager

## Wave 3

- [x] **CR-0002.T03 [ACC-001 to ACC-007, STAT-005, STAT-006]** Account boxes, dialog, status bar, overview, pictures
  - **Covers:** ACC-001 to ACC-007, STAT-003.S4, STAT-005, STAT-006, NFR-OFFL-001
  - **Touches:** `src/ui/`, `src/main/pictures.ts`, `src/main/main.ts`
  - **Depends on:** CR-0002.T02
  - **Result:** 2026-12-27 · tests in the running app, without visible windows; every state looked at in pictures · manager
- [x] **CR-0002.T04 [NFR-PERF-001]** Measure with 5,000 matches
  - **Covers:** NFR-PERF-001.S1
  - **Touches:** `tests/app/`
  - **Depends on:** CR-0002.T03
  - **Result:** 2026-12-27 · 48 to 92 ms per click with 5,000 matches of three accounts (limit 200 ms) · manager

## Wave 4

- [x] **CR-0002.T05** Independent review of code and tests against the requirements
  - **Specialist:** code-reviewer
  - **Depends on:** CR-0002.T04
  - **Result:** 2026-12-27 · 2 must fix, 4 should fix, 3 minor; all fixed with tests. The proofs of the reviewer now end correctly (A-24, A-27) · code-reviewer, manager

## Wave 5

- [x] **CR-0002.T06** `/spec-verify CR-0002`
  - **Depends on:** CR-0002.T05
  - **Result:** 2026-12-27 · converged, see the verify log · manager

## Fix tasks (from /spec-verify)

## Verify log

- 2026-12-27 21:06 · converged · missing 0 · partial 0 · contradicts 0 · unrequested 0 · lint 0 · tests 84/84 logic, 35/35 app · no commit yet +uncommitted · not covered: real answers of Riot for lists, matches and ranks
- 2026-12-27 21:53 · converged · missing 0 · partial 0 · contradicts 0 · unrequested 0 · lint 0 · tests 84/84 logic, 35/35 app · no commit yet +uncommitted · real key: confirmed by the boss
