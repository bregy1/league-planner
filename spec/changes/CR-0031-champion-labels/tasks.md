# Tasks of CR-0031

| Wave | Tasks |
|---|---|
| 1 | T01 |
| 2 | T02 |
| 3 | T03 |

## Tasks

- [x] **T01 Labels from the source, changes by hand on top** · backend-developer
  - **Covers:** SCOUT-038.S1, SCOUT-038.S5, SCOUT-039.S2 to SCOUT-039.S6, SCOUT-040.S1, SCOUT-040.S2, SCOUT-040.S5, SCOUT-041
  - **Touches:** `src/core/traits.ts`, `src/core/kits.ts`, `src/sources/communityDragon.ts`, `src/data/schema.ts`, `src/data/store.ts`, `drizzle/`, `src/main/`, `tests/logic`
- [x] **T02 The page** · backend-developer
  - **Covers:** SCOUT-038, SCOUT-039, SCOUT-040, SCOUT-041
  - **Depends on:** T01
  - **Touches:** `src/ui/pages/Labels.tsx`, navigation, `src/ui/i18n`, `tests/app`
- [x] **T03 Verify** · code-reviewer
  - **Depends on:** T02

## Fix tasks (from /spec-verify)

None yet.

## Verify log

- 2026-12-31 04:01 · converged · missing 0 · partial 0 · contradicts 0 · unrequested 0 · lint 0 · tests 1110/1110 · HEAD 89606a7 clean
