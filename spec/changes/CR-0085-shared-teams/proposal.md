# CR-0085 The same teams for all

- **Type:** baseline · **Status:** verified · **Opened:** 2027-01-01
- **Intent:** A team, a match or a label that one of us enters is there for everybody.

## Why

Part 2 of sharing. The boss, 2027-01-01: "The goal is that i only create the team once and then it is technically shared across my other members. Same goes with enemy teams."

## Scope

TEAM-007. How it works inside is in `tech/sharing.md`, "What is entered by hand". Not in it: watching the draft live (TEAM-008).

SCOUT-003 is changed with it: our own team gets a name, which the others see as well.

## Regression guards

- SCOUT-001, MATCH-001, POOL-010, SCOUT-039, SYN-005: without a code teams, matches, pools, labels and rules SHALL CONTINUE TO work as before.
- SCOUT-009: deleting a team SHALL CONTINUE TO delete what nobody else needs.
- A draft that is being filled in SHALL CONTINUE TO lose nothing of what was entered, whatever arrives meanwhile.

## Impact

New: `src/data/shared/entries.ts`, `src/data/entries.ts`, `src/main/shareEntries.ts`. Changed: `tables.ts` (table `entry`), the pages of teams and matches, the page of a player. New local tables: migration 0028.

## Risks

- Two people who fill in the same draft at once overwrite each other until TEAM-008 is there. The page says who changed it last.

## History

- 2027-01-01 opened and approved: the boss wants team sharing in the first version
- 2027-01-01 in progress: built, reviewed by somebody who had not built it, and what the review found is fixed
- 2027-01-01 verified
