# Delta of CR-0059

## ADDED

### STAT-034 Show normals
- **Status:** approved · **Priority:** MVP · **Since:** CR-0059
- **Requirement:** WHERE "Show normals" is switched on in the match history of a profile, THE SYSTEM SHALL list the stored normal, ARAM and Arena games among the others, each with its mode.
- **Rationale:** The boss, 2026-12-31.
- **Scenarios:**
  - **S1** Given 20 ranked and 5 ARAM games of the same week, when it is switched on, then the 25 stand in one list by time, and the ARAM ones are paler and say "ARAM".
  - **S2** Given these games, then the record, the champions and every other number of the page stay as they were, and a line at the switch says that they do not count.
  - **S3** Given an Arena game, then it shows the place in stead of won or lost, and no lane, opponent or gold difference.
  - **S4** Given a queue tab other than "All", then the switch is not there.
  - **S5** Given the switch, then it stays as it was set while the app is open, for every profile.
  - **S6** Given a profile without a counted game, as at the begin of a season or with somebody who only plays ARAM, then the page says why it has no numbers, and the switch and the list are there all the same.
- **Depends on:** STAT-002, STAT-005

### ACC-017 Load normals when asked for
- **Status:** approved · **Priority:** MVP · **Since:** CR-0059
- **Requirement:** WHEN the player chooses to load normals for a profile, THE SYSTEM SHALL load the newest 100 normal, ARAM and Arena games of each ticked account after everything that counts.
- **Rationale:** The boss, 2026-12-31: "or offers to load it, with hints that it might take a while".
- **Scenarios:**
  - **S1** Given none is stored, then the list offers "Load normals" with the number of games and about how many minutes it takes, and says why (Riot allows only so many questions).
  - **S2** Given it is running, then the list says how many are there, new ones appear by themselves, and it can be stopped.
  - **S3** Given ranked games are still to come, then these are loaded first.
  - **S4** Given the 100 are there, then "Load 100 more" follows, as long as Riot has more.
  - **S5** Given an account whose normals were loaded once, when it is updated, then only its new ones are loaded with it.
  - **S6** Given no Riot key, then the list says that a key is needed.
- **Depends on:** ACC-009

## MODIFIED

### ACC-009 Newest matches first
- **Status:** approved · **Priority:** MVP · **Since:** CR-0002
- **Requirement:** WHILE matches are being loaded, THE SYSTEM SHALL load the newest first and use each one as soon as it is stored.
- **Rationale:** A first load of 1,000 matches takes about 20 minutes. The app must be useful long before it ends.
- **Scenarios:**
  - **S1** Given a new account with 1,000 matches, when 100 are loaded, then SCR-overview shows the numbers of the 100 newest and "100 of 1,000 loaded".
  - **S2** Given a running load, then the progress and the expected remaining time are visible on every page.
  - **S3** Given two new accounts, when matches are loading, then the newest match of both together comes next, not one account after the other.
  - **S4** Given an account with ranked, tournament and other games, when its matches are loaded, then only the ranked ones and those with a tournament code are fetched from Riot (A-19), as long as nobody asked for the others (ACC-017).

## REMOVED

None.
