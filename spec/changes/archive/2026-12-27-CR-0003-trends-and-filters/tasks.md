# Tasks — CR-0003 Trends, breakdown and filters

> Derived from `proposal.md` and `delta.md` by `/spec-plan` on 2026-12-27. Disposable: behaviour changes only in the spec, never here. A ticked box is a claim; `/spec-verify` decides what is done.

**Scope:** ACC-014, STAT-007 to STAT-014 new; STAT-001, STAT-003, STAT-005, NFR-PERF-001 changed · **Waves:** 5 · **Specialists:** manager, code-reviewer
**Risks:** the boss's real data gets a new file version; twice as many requests; speed with 5,000 matches
**Staffing:** all parts share one list of games, so the manager builds them in order; `code-reviewer` checks independently.

## Wave 1

- [x] **CR-0003.T01 [ACC-014, STAT-009]** Load the course of a game, keep the gold at 15 minutes
  - **Covers:** ACC-014.S1 to S6, STAT-009.S1, guards ACC-008, ACC-011, ACC-013
  - **Touches:** `src/data/`, `drizzle/`, `src/sources/riot.ts`, `src/main/sync.ts`, `tests/fakeRiot.ts`
  - **Depends on:** —

## Wave 2

- [x] **CR-0003.T02 [STAT-001, STAT-003, STAT-005, STAT-007 to STAT-014]** Filters, season, trend, groups
  - **Covers:** the calculated part of these scenarios
  - **Touches:** `src/core/`, `src/data/store.ts`, `src/main/service.ts`
  - **Depends on:** CR-0003.T01

## Wave 3

- [x] **CR-0003.T03 [STAT-005, STAT-007, STAT-010 to STAT-014]** Filters, chart, most played, page Statistics
  - **Covers:** the visible part of these scenarios
  - **Touches:** `src/ui/`, `src/main/main.ts`, `src/main/preload.ts`
  - **Depends on:** CR-0003.T02
- [x] **CR-0003.T04 [NFR-PERF-001]** Measure with 5,000 matches
  - **Covers:** NFR-PERF-001.S1, S2
  - **Touches:** `tests/app/speed.spec.ts`
  - **Depends on:** CR-0003.T03

## Wave 4

- [x] **CR-0003.T05** Independent review of code and tests against the requirements
  - **Specialist:** code-reviewer
  - **Depends on:** CR-0003.T04

## Wave 5

- [x] **CR-0003.T06** `/spec-verify CR-0003`
  - **Depends on:** CR-0003.T05

## Fix tasks (from /spec-verify)

## Verify log

- 2026-12-27 22:38 · converged · missing 0 · partial 0 · contradicts 0 · unrequested 0 · lint 0 · tests 115/115 logic, 40/40 app · no commit yet +uncommitted · not covered: real answers of Riot for the course of a game, the real data file of the boss
