# Tasks of CR-0029

| Wave | Tasks |
|---|---|
| 1 | T01 |
| 2 | T02 |
| 3 | T03 |

## Tasks

- [x] **T01 Numbers of a chosen enemy** · backend-developer
  - **Covers:** CNTR-001.S5, CNTR-001.S6, CNTR-016.S2, CNTR-016.S4 to S6
  - **Touches:** `src/core/counters.ts`, `src/main/counterLoad.ts`, `src/main/service.ts`, `src/core/types.ts`, `tests/logic`
- [x] **T02 The second tab** · backend-developer
  - **Covers:** CNTR-016.S1 to S6
  - **Touches:** `src/ui/pages/CounterPick.tsx`, `src/ui/counters.ts`, `src/ui/i18n`, `tests/app/counters.spec.ts`
  - **Depends on:** T01
- [x] **T03 Verify** · test-automator, code-reviewer
  - **Depends on:** T02

## Fix tasks (from /spec-verify)

None yet.

## Verify log

- 2026-12-31 02:15 · converged · missing 0 · partial 0 · contradicts 0 · unrequested 0 · lint 0 · tests 1035/1035 · HEAD 7dc394f clean
