# Guest accounts (`LOOK`)

What does a friend play, and how is it going? Seen on the same page as my own accounts.

- **Journeys:** none · **Screens:** SCR-guests, SCR-profile, SCR-champion · **NFRs:** NFR-PERF-001, NFR-OFFL-001, NFR-PRIV-001, NFR-ACC-001, NFR-INTL-001 · **Decisions:** ADR-0006 · **Mockup:** `../design/mockups/guest-accounts.html` · **Depends on:** ACC, STAT, SCOUT

The boss, 2026-12-28: other people's accounts with the same numbers and the same look as the own ones. They never count in the own numbers, are kept or deleted by themselves after some days, and the page shows when.

The profile of a player of a team (SCOUT-037) is this page already, and accounts of other people are marked as such in the storage (ADR-0006). The pages of LOOK are the one exception to SCOUT-010, which keeps other people out of everything outside the area Team.

**What it costs,** with 100 questions to Riot in 2 minutes, of which a guest may use 70:

| | Questions | Time |
|---|---|---|
| Name, rank, mastery, list of games | 4 | at once |
| The newest 100 ranked games | 100 | about 2 minutes, two thirds of them at once |
| GD@15 | one more for each game | 2 more minutes for 100 games |
| A kept guest without a new game | 1 | at once |

On the PC 100 games take about 2 MB (ADR-0006: 18 KB each).

## Requirements

### LOOK-001 Look somebody up
- **Status:** approved · **Priority:** later · **Since:** —
- **Requirement:** WHEN the player submits a Riot ID and a region on SCR-guests, THE SYSTEM SHALL add this account as a guest, open its profile, and load its newest 100 ranked games.
- **Rationale:** Feature map. 100 games are what a player of a team gets as well (SCOUT-006).
- **Scenarios:**
  - **S1** Given a Riot ID that Riot knows, then its profile opens in a tab beside "Guests"; rank and mastery come first, then the games, the newest first, and the page says how many are still to come and when they are there.
  - **S2** Given a wrong Riot ID, no connection or no valid key, then the same hints as in ACC-001 stand below the field, and the input stays.
  - **S3** Given one of my own accounts, then no guest is added, and the page offers to open my own profile.
  - **S4** Given a player of one of the teams, then the games that are stored are used, and only missing ones are loaded.
  - **S5** Given an account that a guest has already, then the profile of this guest opens, and nothing is added.
- **Depends on:** ACC-001, SCOUT-006

### LOOK-002 The same profile
- **Status:** approved · **Priority:** later · **Since:** —
- **Requirement:** WHEN the player opens a guest, THE SYSTEM SHALL show SCR-profile with the numbers of this guest, in the form and by the rules of SCOUT-037, with the word "Guest" at the top.
- **Rationale:** The boss: "the same way as at yourself".
- **Scenarios:**
  - **S1** Given a guest, then ranks, record, past seasons, roles, champions, last games and "Strengths" stand where they stand on the profile of a player of a team, and queues and period work the same way.
  - **S2** Given a champion or a game is opened from it, then the page has the numbers of the guest, and closing it leads back to this profile.
  - **S3** Given the profile of a guest, then the sidebar shows the accounts of the guest in place of mine, and changing their ticks or the period changes nothing on my own pages.
  - **S4** Given games without GD@15, then the column says "–", and "Load GD@15" says how many games it is about; the values come in while the page stays as it is.
  - **S5** Given an account of a guest, then its menu has the links of ACC-016.
- **Depends on:** SCOUT-037, ACC-016, STAT-009

### LOOK-003 Never in my numbers
- **Status:** approved · **Priority:** later · **Since:** —
- **Requirement:** THE SYSTEM SHALL leave guests and their games out of every number, list and advice outside of SCR-guests and the profiles opened from it.
- **Rationale:** The boss, 2026-12-28.
- **Scenarios:**
  - **S1** Given my accounts and teams, when guests are added, updated or deleted, then every other page and the number of stored matches are the same as without them, also when a guest played with a player of a team.
  - **S2** Given a game in which I played with or against a guest, then it counts once for me as always, and also stands on the profile of the guest.
  - **S3** Given a guest whose account is added to my own ones, then it is no guest any more, and no stored game is loaded again.
  - **S4** Given the app shares with the team, then nothing about a guest leaves this PC: not the name, not the list, and no game that is stored only for a guest.
- **Depends on:** SCOUT-010, TEAM-004

### LOOK-004 Kept, or deleted by itself
- **Status:** approved · **Priority:** later · **Since:** —
- **Requirement:** WHEN a guest that the player has not chosen to keep was last opened 14 days ago, THE SYSTEM SHALL delete it.
- **Rationale:** The boss, 2026-12-28: keep friends, let the rest go. Whoever is still looked at stays.
- **Scenarios:**
  - **S1** Given the field on SCR-guests, then it asks which of the two, with "Delete by itself" chosen; it can be changed at any time, in the list and on the profile.
  - **S2** Given a guest that is not kept, then the list and the profile name the day it goes and how many days are left; opening the profile starts the 14 days anew.
  - **S3** Given the app was closed on that day, then the guest is deleted after the next start, and SCR-guests says who is gone, with "Look up again", until that line is closed.
  - **S4** Given a guest is deleted, then rank, mastery and games go; games that also count for an own account, a player of a team or another guest stay.
  - **S5** Given "Delete now", then the app asks once and says what will be gone.
- **Depends on:** ACC-013

### LOOK-005 Updates come after mine
- **Status:** approved · **Priority:** later · **Since:** —
- **Requirement:** WHILE the app runs, THE SYSTEM SHALL fetch the new ranked games and the rank of every kept guest as often as those of the own accounts, and after them.
- **Rationale:** The boss, 2026-12-28: kept guests like own accounts, but after them, the others only on request.
- **Scenarios:**
  - **S1** Given my accounts, a team and guests with something to load, then mine come first, then the guest whose profile is open, then the teams, then the other guests.
  - **S2** Given ten kept guests without a new game, then a look at all of them asks Riot ten times.
  - **S3** Given a guest that is not kept, then it is looked at anew only when its profile is opened and the last look is two hours old, or with "Update" on SCR-guests.
  - **S4** Given the app is closed while a guest loads, then it goes on after the next start.
- **Depends on:** ACC-008, ACC-011

### LOOK-006 Further accounts of a guest
- **Status:** approved · **Priority:** later · **Since:** —
- **Requirement:** WHEN the player adds a further Riot ID to a guest, THE SYSTEM SHALL show both as accounts of one person.
- **Rationale:** The boss, 2026-12-28: all accounts of a player. Riot has no such lookup, so they are entered by hand.
- **Scenarios:**
  - **S1** Given two accounts, then the profile combines them and has their ticks, as STAT-037 says, and the newest 100 games of both together are loaded.
  - **S2** Given an account that was added by mistake, then it can be taken out again, and the other one stays.
  - **S3** Given any guest, then the app never suggests by itself which account may belong to the same person, because Riot's rules forbid to reveal players.
- **Depends on:** STAT-037

## Out of scope

- Guessing which accounts belong to the same person, and players who hide their name.
- Comparing a guest with me or with a player of a team.
- A search without the part after "#": Riot offers none.
- The whole season of a guest: 100 games say what somebody plays.
- A limit for the number of guests: a kept one costs one question for each look.
