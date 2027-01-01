# CR-0086 Load for the others

- **Type:** baseline · **Status:** verified · **Opened:** 2027-01-01
- **Intent:** An app with a Riot key loads what an app without one asks for.

## Why

Part 1b of sharing. The boss, 2027-01-01: loading for friends by itself, a question only before big loads.

## Scope

TEAM-005, TEAM-006.

## Regression guards

- ACC-011, SCOUT-006: the own accounts SHALL CONTINUE TO be loaded first.
- NFR-PERF-001 and the limits of Riot SHALL CONTINUE TO hold.

## Impact

Changed: `exchange.ts`, `teamLoad.ts`, `sync.ts`, the status bar; a question before a big load.

## Risks

- None that is known.

## History

- 2027-01-01 opened and approved: the boss wants team sharing in the first version
- 2027-01-01 in progress: built, not verified yet
- 2027-01-01 verified
