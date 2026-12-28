# Delta — CR-0011

## IN SCOPE

SCOUT-001 to SCOUT-021

## MODIFIED

### ACC-013 Own matches are kept for good (was: "Matches are kept for good")
- **Status:** approved · **Priority:** MVP · **Since:** CR-0002
- **Requirement:** THE SYSTEM SHALL keep every fetched match of an own account with Riot's complete answer, also after the account was removed.
- **Rationale:** Riot keeps matches only for a limited time (A-03), and later features need values that are not used yet.
- **Scenarios:**
  - **S1** Given a stored match that Riot no longer offers, when an update runs, then it is still there and still counts.
  - **S2** Given a match in which two of the player's accounts took part, when it is stored, then it is fetched once and appears for both accounts.
  - **S3** Given a match that only players of a deleted team played, then it is deleted with the team (SCOUT-009).
  - **S4** Given a data file of an older version of the app, when the app opens it, then it first makes a copy of the file in the same folder, in place of the copy from the last time.

### CNTR-001 Load the public numbers
- **Status:** approved · **Priority:** MVP · **Since:** CR-0009
- **Requirement:** THE SYSTEM SHALL load for each champion of the pool in its main role, and afterwards for each champion the own team plays often (A-77) in the role of its player, the games and wins against every lane opponent from OP.GG and Lolalytics, one request at a time and in the background.
- **Rationale:** ADR-0003: two sources, only the player's pool and the own team, politely.
- **Scenarios:**
  - **S1** Given 12 champions in the pool, then besides one list with the general strength of all champions only these 12 are asked for, never two requests at once, with a pause between them, and the pages stay usable meanwhile and say "4 of 12 loaded".
  - **S2** Given a parked champion, when it is set to Playing, then its numbers are loaded without a restart.
  - **S3** Given a champion in the learning plan without a game, then the role it is played in most by others counts as its main role.
  - **S4** Given a request, then it holds the champion, the role and the name of the program, and nothing about the player.
  - **S5** Given an own team, then the champions of the team mates follow after the own ones, at the same pace; champions of the enemy are not asked for.
- **Depends on:** POOL-004, NFR-PRIV-001
