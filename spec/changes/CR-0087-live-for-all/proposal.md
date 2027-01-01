# CR-0087 Live for all

- **Type:** baseline · **Status:** verified · **Opened:** 2027-01-01
- **Intent:** What one of us enters is seen by the others at once.

## Why

The boss, 2027-01-01: "for the draft, if a person enters something, and another client has the same draft open it does live update? Like in general, the app has to be reactive."

## Scope

TEAM-008, and TEAM-011 changed: what is typed goes within seconds and not after half a minute, and an app in front looks every 15 seconds for what the others typed. Matches and ranks still come every ten minutes.

## Regression guards

- TEAM-004, TEAM-006: matches, ranks and requests SHALL CONTINUE TO be exchanged as before, every ten minutes and around a load.
- TEAM-007.S10: what stands open in a form or a note SHALL CONTINUE TO lose nothing when something arrives.
- MATCH-005, MATCH-013: without a code, entering a match and setting it live SHALL CONTINUE TO work as before.
- TEAM-011.S1: an app that nobody uses SHALL CONTINUE TO let the database sleep.
- NFR-PERF-001: no page SHALL become slower by it.

## Impact

Shared tables: who writes a match, and the live match; the trigger of `entry` refuses a match from somebody who does not write it. No shared database exists yet, so step 2 of the tables is changed in place. New: `src/main/live…`, the line over an open match. Changed: `exchange.ts`, `sharing.ts`, `shareEntries.ts`, `OpenMatch.tsx`, `live.tsx`, the page "Docs".

## Risks

- The database is awake as long as somebody uses the app in front. By the count in `tech/sharing.md` that is the same as before on an evening with several of us, and more when one is alone.
- Not tried with the real database before the codes are given out.

## History

- 2027-01-01 opened and approved: asked for by the boss, in progress
- 2027-01-01 verified
