# Tasks — CR-0017

- [x] **T01 [MATCH-009, MATCH-010]** Which game belongs to a match, and where it goes, tests first · `src/core/results.ts`
- [x] **T02 [MATCH-009, MATCH-011]** List of tournament games and bans, the look, stored in one step · `src/sources/riot.ts`, `src/main/resultLoad.ts`, `src/data/`
- [x] **T03 [MATCH-012]** The line on the page of a match, in both languages · `src/ui/matches/`
- [x] **T04 [all, NFR-ACC-001, NFR-INTL-001]** Tests in the running app · `tests/app/`
- [x] **T05** Independent review, then `/spec-verify CR-0017`

## Verify log

- 2026-12-29 00:30 · converged · missing 0 · partial 0 · contradicts 0 · unrequested 0 · lint 0 · tests 837/837 · HEAD d0e1e12 clean
  - 708 logic, 127 in the app, 2 for speed. "The pages fit into the window" ran out of time once while the logic tests ran beside it, and passed twice alone.
  - Two independent reviews: twelve faults found and fixed, each with a test that fails on the code before.
