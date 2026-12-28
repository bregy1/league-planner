# Tasks — CR-0007

Shared shapes (`src/core/types.ts`, `src/main/preload.ts`, signatures in `src/core/pool.ts`) are fixed first, so that T01 to T03 run side by side.

- [x] **T01** Calculation: estimate, sorting into groups, rely on, check of the rating, plan, suggestions
  - **Covers:** POOL-001 to POOL-008 (numbers) · **Touches:** `src/core/pool.ts`, `tests/logic/pool.test.ts`
- [x] **T02** Data and loading: tables, mastery, calls
  - **Covers:** POOL-001.S7, POOL-004, POOL-005, POOL-007, POOL-009, POOL-010 · **Touches:** `src/data/`, `drizzle/`, `src/sources/riot.ts`, `src/main/`, `tests/logic/{store,sync,service,storage}.test.ts`, stand-ins for Riot
- [x] **T03** Page and dialog
  - **Covers:** POOL-001 to POOL-008 (display), STAT-021 · **Touches:** `src/ui/`
- [x] **T04** Tests in the running app, speed on the new page (after T01 to T03)
  - **Covers:** all scenarios the player sees, NFR-PERF-001 · **Touches:** `tests/app/`
- [x] **T05** Independent review, then `/spec-verify`

## Verify log
- 2026-12-28 03:15 · converged · missing 0 · partial 0 · contradicts 0 · unrequested 0 · lint 0 · tests 267/267 (205 logic, 61 app, 1 speed) · HEAD 39efbdc clean
