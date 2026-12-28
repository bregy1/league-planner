# Tasks — CR-0004 Champion pages and a look that leads the eye

> Derived from `proposal.md` and `delta.md` by `/spec-plan` on 2026-12-28. Disposable: behaviour changes only in the spec, never here. A ticked box is a claim; `/spec-verify` decides what is done.

**Scope:** STAT-015 to STAT-022 new; STAT-007, NFR-PERF-001 changed; STAT-010 removed · **Waves:** 4 · **Specialists:** manager, code-reviewer
**Staffing:** calculation, pages and look build on each other, so the manager builds them in order; `code-reviewer` checks independently.

## Wave 1

- [x] **CR-0004.T01 [STAT-016 to STAT-020]** Calculate: comparison, matchups, lane, length, queues and roles
  - **Covers:** the calculated part of these scenarios
  - **Touches:** `src/core/`, `src/data/store.ts`, `src/main/service.ts`, `tests/logic/`
  - **Depends on:** —
- [x] **CR-0004.T02 [STAT-021]** Fetch and keep the large pictures
  - **Covers:** STAT-021.S2, S3
  - **Touches:** `src/main/pictures.ts`, `src/sources/dataDragon.ts`, `src/main/main.ts`, `tests/fakeRiot.ts`
  - **Depends on:** —

## Wave 2

- [x] **CR-0004.T03 [STAT-015 to STAT-022, STAT-007]** Pages and new look; the trend goes
  - **Covers:** the visible part of these scenarios
  - **Touches:** `src/ui/`, `tests/app/`
  - **Depends on:** CR-0004.T01, CR-0004.T02

## Wave 3

- [x] **CR-0004.T04 [NFR-PERF-001, NFR-ACC-001]** Measure with 5,000 matches, check contrast and keyboard
  - **Covers:** NFR-PERF-001.S1 to S3, guards
  - **Touches:** `tests/app/`
  - **Depends on:** CR-0004.T03
- [x] **CR-0004.T05** Independent review of code and tests against the requirements
  - **Specialist:** code-reviewer
  - **Depends on:** CR-0004.T03

## Wave 4

- [x] **CR-0004.T06** `/spec-verify CR-0004`
  - **Depends on:** CR-0004.T04, CR-0004.T05

## Wave 5 — after the boss tried it

- [x] **CR-0004.T07 [STAT-017]** Order matchups by how much they say
  - **Covers:** STAT-017.S1, S2, S9, S10
  - **Touches:** `src/core/stats.ts`, `src/ui/Matchups.tsx`, `src/ui/style.css`, `src/ui/i18n/`, `tests/`
  - **Depends on:** —

## Fix tasks (from /spec-verify)

## Verify log

- 2026-12-28 01:25 · converged · missing 0 · partial 0 · contradicts 0 · unrequested 0 · lint 0 · tests 172/172 (127 logic, 44 app, 1 speed) · HEAD d47b9c3 clean
- 2026-12-28 01:37 · converged · missing 0 · partial 0 · contradicts 0 · unrequested 0 · lint 0 · tests 174/174 (128 logic, 45 app, 1 speed) · HEAD 3bbe798 clean
