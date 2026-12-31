# Tasks of CR-0049

| Wave | Tasks |
|---|---|
| 1 | T01 |
| 2 | T02 |
| 3 | T03 |
| 4 | T04 |

## Tasks

- [x] **T01 Numbers and loading** · backend-developer
  - **Covers:** the logic of SYN-002, SYN-003, SYN-004, SYN-005, SYN-007, SYN-008
  - **Touches:** new `src/core/synergy.ts`, `src/core/teamCheck.ts`, `src/sources/opgg.ts`, `src/data/schema.ts` with a migration, `src/data/store.ts`, `src/main/service.ts`, `types.ts`, `inputs.ts`, `preload.ts`, tests in `tests/logic`
- [x] **T02 The page** · backend-developer
  - **Covers:** SYN-001 to SYN-005, SYN-007, SYN-008
  - **Touches:** new `src/ui/pages/Synergies.tsx`, `src/ui/synergies/`, `synergies.css`, sidebar, texts, `tests/app/synergies.spec.ts`
- [x] **T03 Flaws found by an independent review of fe5507a** · backend-developer
  - **Covers:** SYN-001.S4, SYN-002.S3, S7, S8, SYN-003.S6, S7, SYN-004.S5 to S7, SYN-007 (with CR-0052), SYN-008.S2, S7, the sentences of the rules, the checks and the players, long names in the matrix, tests that claimed more than they checked
- [x] **T04 Verify** · code-reviewer

## Fix tasks (from /spec-verify)

None yet.

## Verify log

- 2026-12-31 08:55 · converged · missing 0 · partial 0 · contradicts 0 · unrequested 0 · lint 0 · tests 1413/1413 · HEAD a8dad3d clean
