# Tasks of CR-0032

Starts after CR-0030, because both change the account boxes and the head of the Overview.

| Wave | Tasks |
|---|---|
| 1 | T01 |
| 2 | T02, T03 |
| 3 | T04 |

## Tasks

- [x] **T01 Queues and ranks are stored** · backend-developer
  - **Covers:** STAT-002, ACC-009.S4
  - **Touches:** `src/core/match.ts`, `src/core/rank.ts`, `src/sources/riot.ts`, `src/main/sync.ts`, `src/main/teamLoad.ts`, `src/data/`, `drizzle/`, `tests/logic`
- [x] **T02 The filter names the queues there are** · backend-developer
  - **Covers:** STAT-002.S4
  - **Depends on:** T01
  - **Touches:** `src/ui/PageBar.tsx`, `src/ui/i18n`, `tests/app`
- [x] **T03 The rank follows the queue** · backend-developer
  - **Covers:** STAT-024, ACC-007.S4
  - **Depends on:** T01
  - **Touches:** `src/ui/HighestRank.tsx`, `src/ui/Accounts.tsx`, `tests/app`
- [x] **T04 Verify** · code-reviewer
  - **Depends on:** T02, T03

## Fix tasks (from /spec-verify)

None yet.

## Verify log

- 2026-12-31 06:07 · converged · missing 0 · partial 0 · contradicts 0 · unrequested 0 · lint 0 · tests 1198/1198 · HEAD 04660d0 clean
