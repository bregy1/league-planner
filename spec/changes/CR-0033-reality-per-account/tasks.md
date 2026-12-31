# Tasks of CR-0033

| Wave | Tasks |
|---|---|
| 1 | T01 |
| 2 | T02 |
| 3 | T03 |

## Tasks

- [x] **T01 A result for each account** · backend-developer
  - **Covers:** REAL-001.S9, REAL-002.S1, S3, S6, S7
  - **Touches:** `src/core/reality.ts`, `src/data/reality.ts`, `src/main/reality.ts`, `tests/logic/reality.test.ts`
- [x] **T02 The page follows the ticks and names the accounts** · backend-developer
  - **Covers:** REAL-001.S2, S9, REAL-002.S7, REAL-004
  - **Touches:** `src/ui/pages/Reality.tsx`, `src/ui/i18n/*.reality.json`, `tests/app/reality.spec.ts`
  - **Depends on:** T01
- [x] **T03 Verify** · code-reviewer
  - **Depends on:** T02

## Fix tasks (from /spec-verify)

None yet.

## Verify log
- 2026-12-31 03:02 · converged · missing 0 · partial 0 · contradicts 0 · unrequested 0 · lint 0 · tests 1060/1060 · HEAD 82cd02f clean
