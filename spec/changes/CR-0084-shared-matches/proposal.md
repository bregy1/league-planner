# CR-0084 Matches and ranks for all

- **Type:** baseline · **Status:** verified · **Opened:** 2027-01-01
- **Intent:** A match that one of us has loaded from Riot is there for everybody.

## Why

Part 1b of sharing (`product/team.md`). Without it every friend loads the same matches again with a key of their own.

## Scope

TEAM-004, TEAM-009, TEAM-011, TEAM-014, and what CR-0075 left open: TEAM-001.S1 and TEAM-003.S1, S3. How it works inside is in `tech/sharing.md`.

## Regression guards

- STAT-001, STAT-002: every number SHALL CONTINUE TO be the same as without sharing, from the same matches.
- ACC-008: an app without a code SHALL CONTINUE TO load as before.
- NFR-PERF-001: a page SHALL CONTINUE TO be there within 200 ms while matches are taken.
- NFR-PRIV-001: nothing but what `team.md` lists SHALL leave the PC.

## Impact

New: `src/data/shared/matches.ts`, `accounts.ts`, `forms.ts`, `src/data/exchange.ts`, `src/main/exchange.ts`. Changed: `sharing.ts`, `sync.ts`, `teamLoad.ts`, `main.ts`, the box "Sharing", the status bar. New local tables: migration 0027.

## Risks

- How long five apps keep the database awake is only an estimate until an evening with all of them.

## History

- 2027-01-01 opened and approved: the boss wants team sharing in the first version
- 2027-01-01 verified
