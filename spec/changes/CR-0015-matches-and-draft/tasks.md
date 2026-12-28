# Tasks — CR-0015

- [x] **T01 [MATCH, DRAFT-009, DRAFT-011]** Shared types of matches, advice and pages · `src/core/fixture.ts`, `src/core/advice.ts`, `src/core/team.ts`, `src/core/types.ts`
- [x] **T02 [DRAFT-004, DRAFT-006, DRAFT-009 to DRAFT-016, MATCH-002, MATCH-003, MATCH-007, SCOUT-012.S9]** Maths of the advice and rules of a match, tests first · `src/core/`, `tests/logic/{advice,fixture,draft,facts,compare}.test.ts`
- [x] **T03 [MATCH-001 to MATCH-008, SCOUT-001, 004, 006, 008, 009, 018, 020]** Storage with migration, matchups of all five roles, teams without a match day, service · `src/data/`, `drizzle/`, `src/sources/`, `src/main/`
- [x] **T04 [SCOUT-001, 012, 020, 023, DRAFT-008]** Overview with ten players, page of a player, tabs, Teams · `src/ui/pages/{Facts,Player,Teams}.tsx`, `src/ui/comparison/`, `src/ui/teams/`
- [x] **T05 [MATCH-001 to MATCH-008, DRAFT-001 to DRAFT-007, DRAFT-009 to DRAFT-017, SCOUT-018]** Page Matches with the draft tool and the questions · `src/ui/pages/Matches.tsx`, `src/ui/matches/`
- [x] **T06 [all, NFR-PERF-001, NFR-ACC-001, NFR-INTL-001]** Tests in the running app, keyboard, contrast, German, speed, update of the data of an older version · `tests/app/`
- [x] **T07** Independent review, then `/spec-verify CR-0015`

T02 to T05 run at the same time, each in its own files.

## Verify log

- 2026-12-28 23:28 · converged · missing 0 · partial 0 · contradicts 0 · unrequested 0 · lint 0 · tests 787/787 · HEAD f0a7b78 clean
