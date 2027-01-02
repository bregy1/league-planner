# Tasks of CR-0114

- [x] **T01 Read a copied page: team and match of the Prime League** · tests first
  - **Covers:** IMP-001.S6, IMP-006, IMP-007
- [x] **T02 Time and page of a match, pages of a team, stored and shared** · tests first
  - **Covers:** IMP-003, MATCH-008, IMP-010
- [x] **T03 Five of a team play** · tests first
  - **Covers:** IMP-004, IMP-005
- [x] **T04 A match and its enemy from a page** · tests first
  - **Covers:** IMP-002, IMP-004, IMP-010
- [x] **T05 The Alpine League: source and daily look** · tests first
  - **Covers:** IMP-008, IMP-009, NFR-PRIV-001
- [x] **T06 The pages: paste fields, link, time, five, what the league says** · tests with it
  - **Covers:** IMP-001 to IMP-010, MATCH-001, MATCH-008
- [x] **T07 Docs, screens, assumptions, ADR-0003, sharing** · manager
- [x] **T08 Verify** · manager

## Fix tasks (from /spec-verify)

### Fix round 1 — review of 2027-01-02

- [x] **T09 Another date from an older app was overwritten when the league moved the match** · IMP-010.S2, IMP-003.S4
  - **Gap:** contradicts — `src/data/entries.ts` — the time stayed on the old day, and the match looked as if nobody had touched it
- [x] **T10 Any change of a match without a time said that the time was taken out, for everybody** · IMP-003.S2
  - **Gap:** contradicts — `src/data/fixtures.ts`
- [x] **T11 An app that was updated later than the others never got times, pages and links** · IMP-003.S1, IMP-005.S2, A-472
  - **Gap:** partial — `drizzle/0034_leagues.sql`
- [x] **T12 The Alpine League was asked every hour after some faults, and every minute after one of this app** · IMP-009.S3, IMP-009.S8
  - **Gap:** contradicts — `src/main/leagueLook.ts`, `src/sources/alpineLeague.ts`
- [x] **T13 Riot IDs on another page of the Prime League, or on that of another team, went into the form** · IMP-007.S4, IMP-001.S8
  - **Gap:** partial — `src/ui/teams/TeamForm.tsx`, `src/ui/teams/draft.ts`
- [x] **T14 A match that was played took the page of the next one** · IMP-002.S8, IMP-008.S8
  - **Gap:** partial — `src/core/leagueMatch.ts`

## Verify log

- 2027-01-02 06:08 · converged · missing 0 · partial 0 · contradicts 0 · unrequested 0 · lint 0 · tests logic 423, app 118 of the touched parts · HEAD 26d6f30 clean
