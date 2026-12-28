# CR-0012 Archive of past enemy teams

- **Type:** change · **Status:** closed · **Opened:** 2026-12-28
- **Intent:** An enemy team stays with everything loaded for it, and moves to an archive two weeks after its match, so that the list stays short.

## Why

Decided by the boss on 2026-12-28: "We start with keeping anything, and just have teams be archived in 14 days, so the list stays tidy right. So archived are in subfolder or somewhere in the ui after "show archived" or whatever." (ADR-0006, revision)

## Affected

- **IDs:** MODIFIED SCOUT-004, SCOUT-009, SCOUT-012, ACC-013
- **Screens:** SCR-teams, SCR-comparison

## Out of scope

- Loading an archived team by itself: only a click does that, as for any past match day (SCOUT-008.S2).
- Notes on how the match went.

## Regression guards

- SCOUT-008: a team with a past match day SHALL CONTINUE TO load nothing without a click. (test: `tests/logic/teamLoad.test.ts`)
- SCOUT-010, ACC-013: the own pages SHALL CONTINUE TO be the same whatever teams are stored or archived. (test: `tests/logic/apart.test.ts`)
- SCOUT-009.S3: deleting a team SHALL CONTINUE TO leave the games of own accounts and of other teams. (test: `tests/logic/teamStore.test.ts`)
- NFR-PERF-001: the page Teams SHALL CONTINUE TO answer within 200 ms, also with 60 archived teams. (test: new)

## Impact

- **Code:** `src/core/team.ts`, `src/main/teamService.ts`, `src/main/teamLoad.ts`, `src/main/roster.ts`, `src/main/comparison.ts`, `src/main/inputs.ts`, `src/main/preload.ts`, `src/data/teams.ts`, `src/ui/pages/Teams.tsx`, `src/ui/teams/`, texts
- **Tests to change:** teamLoad, teamService, teamStore, apart, texts, `tests/app/teams.spec.ts`
- **Data:** nothing is changed in the file. The column for "Keep" stays, unused. A team marked with "Keep" goes to the archive like the others.
- Found by the tags `SCOUT-009`, `SCOUT-004` and by the words keep, kept, delete.

## Other spec updates

- `design/screens.md`, SCR-teams: default state without the day of deletion; new state "archive open"; SCR-comparison: an archived team can be compared.
- `product/assumptions.md`: A-73 replaced, A-90 and A-91 new.

## Order of closing

After CR-0011, which this one changes.

## History

- 2026-12-28 opened and approved: asked for by the boss; small choices recorded as A-90 and A-91
- 2026-12-28 verified: built, reviewed by a second agent, five points repaired
- 2026-12-28 closed (spec v7.0)
