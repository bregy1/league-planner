# Tasks of CR-0036

| Wave | Tasks |
|---|---|
| 1 | T01 |
| 2 | T02 |
| 3 | T03 |

## Tasks

- [x] **T01 Lines, two files, crash file** · backend-developer
  - **Covers:** SET-014, SET-015, SET-016.S1, SET-016.S3, SET-016.S4
  - **Touches:** `src/main/log.ts`, `src/main/main.ts`, the loading services in `src/main/`, `tests/logic/log.test.ts`
- [x] **T02 Copy and the message after a crash** · backend-developer
  - **Covers:** SET-016.S2, SET-017
  - **Depends on:** T01
  - **Touches:** `src/main/preload.ts`, `src/core/types.ts`, `src/ui/pages/Settings.tsx`, `src/ui/Shell.tsx`, `src/ui/i18n`, `tests/app`
- [x] **T03 Verify** · code-reviewer
  - **Depends on:** T02

## Fix tasks (from /spec-verify)

None yet.

## Verify log

- 2026-12-31 04:01 · converged · missing 0 · partial 0 · contradicts 0 · unrequested 0 · lint 0 · tests 1110/1110 · HEAD 89606a7 clean
