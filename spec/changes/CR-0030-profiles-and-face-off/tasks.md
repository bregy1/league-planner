# Tasks of CR-0030

| Wave | Tasks |
|---|---|
| 1 | T01, T03 |
| 2 | T02 |
| 3 | T04 |

## Tasks

- [ ] **T01 Numbers of any player** · backend-developer
  - **Covers:** SCOUT-037.S1 to S3, S5, S7
  - **Touches:** `src/core/types.ts`, `src/main/service.ts`, `src/main/inputs.ts`, `src/main/index.ts`, `src/preload`, `tests/logic`
- [ ] **T02 The profile** · backend-developer
  - **Covers:** SCOUT-021.S2, SCOUT-023.S8, SCOUT-032.S2, SCOUT-037.S1 to S8
  - **Touches:** `src/ui/App.tsx`, `src/ui/Shell.tsx`, `src/ui/comparison/Tabs.tsx`, `src/ui/pages/Overview.tsx`, `src/ui/pages/Teams.tsx`, `src/ui/pages/Profile.tsx`, `src/ui/i18n`, `tests/app`
  - **Depends on:** T01
- [ ] **T03 Name and symbol of the page for comparing** · backend-developer
  - **Covers:** SCOUT-025.S4, SCOUT-025.S8, SCOUT-031.S4
  - **Touches:** `src/ui/PageSymbol.tsx`, `src/ui/teams/OpenTeam.tsx`, `src/ui/i18n`, `tests/app`
- [ ] **T04 Verify** · test-automator, code-reviewer
  - **Depends on:** T01, T02, T03

## Fix tasks (from /spec-verify)

None yet.

## Verify log
