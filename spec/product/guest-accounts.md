# Guest accounts (`LOOK`)

What does a friend play, and how is it going? Seen on the same page as my own accounts.

- **Journeys:** none · **Screens:** SCR-guests (planned), SCR-profile, SCR-champion · **NFRs:** NFR-PERF-001, NFR-OFFL-001, NFR-PRIV-001, NFR-ACC-001, NFR-INTL-001 · **Decisions:** ADR-0006 · **Mockup:** `../design/mockups/guest-accounts.html` · **Depends on:** ACC, STAT, SCOUT

The boss, 2026-12-28: other people's accounts with the same numbers and the same look as the own ones. They never count in the own numbers, are kept or deleted by themselves after some days, and the page shows when.

**What is there already:** the profile of a player of a team (SCOUT-037) is this page, and accounts of other people are marked as such in the storage (ADR-0006). New are the list, the day on which a guest goes, and the deleting. SCOUT-010 says that other people stay out of everything outside the area Team; the pages of LOOK become the one exception, in the change request.

**What it costs,** with 100 questions to Riot in 2 minutes, of which a guest may use 70:

| | Questions | Time |
|---|---|---|
| Name, rank, mastery, list of games | 4 | at once |
| The newest 50 ranked games | 50 | under a minute |
| The newest 100 | 100 | about 2 minutes, two thirds of them at once |
| A whole season, such as 408 games | 412 | about 10 minutes |
| GD@15 | one more for each game | 2 more minutes for 100 games |
| Updating a kept guest | 2, and one for each new game | seconds |

On the PC 100 games take about 2 MB (ADR-0006: 18 KB each).

## Requirements

### LOOK-001 Look somebody up
- **Status:** draft · **Priority:** later · **Since:** —
- **Requirement:** WHEN the player submits a Riot ID and a region on SCR-guests, THE SYSTEM SHALL add this account as a guest, open its profile, and load its newest 100 ranked games.
- **Rationale:** Feature map. 100 games are what a player of a team gets as well (SCOUT-006).
- **Scenarios:**
  - **S1** Given a Riot ID that Riot knows, then rank and champions by mastery are there at once, the games follow, the newest first, and the page says how many are there and how long the rest takes.
  - **S2** Given a wrong Riot ID, no connection or no valid key, then the same hints as in ACC-001 stand below the field, and the input stays.
  - **S3** Given one of my own accounts, then no guest is added, and the page offers to open my own profile.
  - **S4** Given a player of one of the teams, then the games that are stored are used, and only missing ones are loaded.
  - **S5** Given somebody who is a guest already, then the profile opens, and nothing is added.
- **Depends on:** ACC-001, SCOUT-006

### LOOK-002 The same profile
- **Status:** draft · **Priority:** later · **Since:** —
- **Requirement:** THE SYSTEM SHALL show a guest on SCR-profile in the form and by the rules of SCR-overview, with the word "Guest" at the top.
- **Rationale:** The boss: "the same way as at yourself".
- **Scenarios:**
  - **S1** Given a guest, then ranks, record, peak, past seasons, roles, champions and last games stand where they stand on my own profile, and queues and period work the same way.
  - **S2** Given a champion is chosen, then SCR-champion opens with the numbers of the guest, and "Back" leads to this profile.
  - **S3** Given a guest is open, then the sidebar shows the accounts of the guest in place of mine, and changing their ticks or the period changes nothing on my own pages.
  - **S4** Given GD@15, then it says "–" until "Load GD@15" is chosen; the button says how long it takes.
  - **S5** Given the menu of a guest, then it has the links of ACC-016.
- **Depends on:** SCOUT-037, ACC-016, STAT-009

### LOOK-003 Never in my numbers
- **Status:** draft · **Priority:** later · **Since:** —
- **Requirement:** THE SYSTEM SHALL leave guests and their games out of every number, list and advice outside of SCR-guests and the profiles opened from it.
- **Rationale:** The boss, 2026-12-28.
- **Scenarios:**
  - **S1** Given my accounts and teams, when guests are added, updated or deleted, then every other page and the number of stored matches are the same as without them.
  - **S2** Given a game in which I played with or against a guest, then it counts once for me as always, and also stands on the profile of the guest.
  - **S3** Given a guest whose account is added to my own ones, then it is no guest any more, and no stored game is loaded again.
- **Depends on:** SCOUT-010

### LOOK-004 Kept, or deleted by itself
- **Status:** draft · **Priority:** later · **Since:** —
- **Requirement:** THE SYSTEM SHALL delete a guest 14 days after it was last opened, unless the player has chosen to keep it.
- **Rationale:** The boss, 2026-12-28: keep friends, let the rest go. Whoever is still looked at stays.
- **Scenarios:**
  - **S1** Given the field on SCR-guests, then it asks which of the two, with "Delete by itself" chosen; it can be changed at any time, in the list and on the profile.
  - **S2** Given a guest that is not kept, then the list and the profile name the day, such as "until 15.01., 14 days left"; opening the profile starts the 14 days anew.
  - **S3** Given the app was closed on that day, then the guest is deleted at the next start, and SCR-guests says once who is gone, with "Look up again".
  - **S4** Given a guest is deleted, then rank, mastery and games go; games in which an own account or a player of a team took part stay.
  - **S5** Given "Delete now", then the app asks once and says what will be gone.
- **Depends on:** ACC-013

### LOOK-005 Updates come after mine
- **Status:** draft · **Priority:** later · **Since:** —
- **Requirement:** WHEN an update of the own accounts has ended, THE SYSTEM SHALL fetch the new ranked games and the rank of every kept guest.
- **Rationale:** The boss, 2026-12-28: kept guests like own accounts, but after them, the others only on request.
- **Scenarios:**
  - **S1** Given my accounts, a team and guests with something to load, then mine come first, then the guest whose profile is open, then the team, then the other guests.
  - **S2** Given ten kept guests without a new game, then the update sends 20 questions.
  - **S3** Given a guest that is not kept, then it is updated only with "Update" while its profile is open.
  - **S4** Given the app is closed while a guest loads, then it goes on after the next start.
  - **S5** Given a guest that was renamed, then its current name is taken over as for an own account (ACC-007.S3).
- **Depends on:** ACC-008, ACC-011

### LOOK-006 Further accounts of a guest
- **Status:** draft · **Priority:** later · **Since:** —
- **Requirement:** WHEN the player adds a further Riot ID to a guest, THE SYSTEM SHALL show both as accounts of one person.
- **Rationale:** The boss, 2026-12-28: all accounts of a player. Riot has no such lookup, so they are entered by hand.
- **Scenarios:**
  - **S1** Given two accounts, then the profile says "Combined, 2 accounts" and has their ticks, as STAT-037 says, and the newest 100 games of both together are loaded.
  - **S2** Given the account is added, then where it is known from can be written down, and stands at the account.
  - **S3** Given an account added by mistake, then it can be taken out again, and the other one stays.
  - **S4** Given any guest, then the app never suggests by itself which account may belong to the same person, because Riot's rules forbid to reveal players.
- **Depends on:** STAT-037

## To decide

The first three stand in the box "Please decide" of the preview. The text above has the proposals.

1. **When is a guest deleted?** 14 days after it was last opened (proposal), 7 or 30.
2. **How many games are loaded for one?** The newest 100 in about 2 minutes (proposal), 50 in under a minute, or the whole season in about 10 minutes and more.
3. **GD@15 of a guest?** Only on a click (proposal), always, or never. ADR-0006 says never for players of a team, because it doubles the questions.

Smaller ones, which Claude decides if nothing is said:

- **Place:** the page "Guests" stands below "Profile" in the area Solo and has a colour of its own (sand), so that nobody takes its numbers for the own ones.
- **Sharing (TEAM):** guests stay on this PC. TEAM-004 would give every loaded game to all; those that only a guest played are left out.
- **No limit** for the number of guests: a kept one costs 2 questions for each update.

## Out of scope

- Guessing which accounts belong to the same person, and players who hide their name.
- Comparing a guest with me or with a player of a team.
- A search without the part after "#": Riot offers none.
