# Sharing with friends (`TEAM`)

How do all five see the same teams, matches and numbers, when only one of us has a Riot key?

- **Journeys:** J-07, J-09 · **Screens:** SCR-settings, SCR-shell, SCR-match, a new one for sharing (planned) · **NFRs:** NFR-PRIV-001, NFR-SEC-001, NFR-OFFL-001, NFR-INTL-001 · **Decisions:** ADR-0008 (Neon, no own server), ADR-0014 (the login comes with the app) · **Depends on:** SCOUT, MATCH, POOL

One online database, which every app reaches by itself. It is a cache: every app works everything out itself and keeps a local copy, so the database can be emptied or moved without a loss. Whoever has a Riot key loads, everybody else reads.

**Shared:** matches as the app uses them, ranks, the teams with their players, matches with drafts, notes on them, champion pools with own rating and learning goals, labels and label rules.
**Never shared:** the Riot key, Riot's complete answers, matchup notes marked as private, settings, the AI analysis, public numbers of OP.GG and Lolalytics (every app loads its own; whether friends may do so is asked at OP.GG first).

## Requirements

### TEAM-001 The shared database is ready
- **Status:** draft · **Priority:** MVP · **Since:** —
- **Requirement:** THE SYSTEM SHALL reach the shared database with the login that comes with the installed app, which can read, add and change, but not delete or empty anything.
- **Rationale:** ADR-0014. The boss, 2026-12-31: friends shall not have to enter anything.
- **Scenarios:**
  - **S1** Given the installed app, then nobody enters an address, a code or a password.
  - **S2** Given a database of a newer version of the app, then the page says that this app has to be updated, and nothing is written.
  - **S3** Given an app built from the public code, then it has no login and works alone, and the page says so.
  - **S4** Given something in the database that is not in the expected form, then it is left out, and the rest works.
  - **S5** Given the login is used by somebody else, then nothing can be deleted or emptied with it, a stored match cannot be changed, and an entry that was overwritten can be brought back.

### TEAM-003 Say who I am
- **Status:** draft · **Priority:** MVP · **Since:** —
- **Requirement:** WHEN the app is started for the first time and the shared database has our team, THE SYSTEM SHALL ask which of its players this is.
- **Rationale:** No account, no login, no Riot key needed.
- **Scenarios:**
  - **S1** Given the players of our team, then one click chooses, and the page Profile has the accounts of this player; "Not in the list" leads to the usual start with a Riot key.
  - **S2** Given the choice, then it can be changed in the settings.
  - **S3** Given "Do not share", then nothing is written or read any more, and the local copy stays.
  - **S4** Given the question, then it says that everything shared is as good as public, and what is never shared.

### TEAM-004 Give and take matches
- **Status:** draft · **Priority:** MVP · **Since:** —
- **Requirement:** THE SYSTEM SHALL put every match it loads from Riot into the shared database, and take from there those of the accounts it knows.
- **Rationale:** The same match is loaded from Riot once for all of us.
- **Scenarios:**
  - **S1** Given a match that is there already, then nothing is written a second time.
  - **S2** Given an app with a key, then it asks the shared database first and loads from Riot only what is missing there.
  - **S3** Given 5,000 matches to give for the first time, then it runs in the background with its share, can be paused, and goes on after a restart.
  - **S4** Given no connection, then the app works with its own copy and gives and takes later.
  - **S5** Given the numbers of a page, then they are the same on two PCs that have taken everything.

### TEAM-005 Ask for an update
- **Status:** draft · **Priority:** MVP · **Since:** —
- **Requirement:** WHEN an account is due for a new look and the app has no Riot key that works, THE SYSTEM SHALL leave one update request for it in the shared database.
- **Rationale:** The boss, 2027-01-01: refreshed when opened, "op.gg style"; the own accounts and the own team every two hours. Due is what CR-0071 says (ACC-008, SCOUT-008, SCOUT-051), the same with and without a key.
- **Scenarios:**
  - **S1** Given an account that somebody opens and that was last looked at more than two hours ago, by whomever, then the request is left without a click, and the page shows what there is and how old it is.
  - **S2** Given another app has looked at it within the two hours, then its result is taken and no request is left.
  - **S3** Given a request is there already, then no second one is made, whoever asks.
  - **S4** Given "Update" without a key, then everything new in the shared database is taken, and requests are left for the rest.
  - **S5** Given a request that nobody has answered, then the page says since when it waits.

### TEAM-006 Load for the others
- **Status:** draft · **Priority:** MVP · **Since:** —
- **Requirement:** WHILE an app has a Riot key that works and there are open requests, THE SYSTEM SHALL load them after its own accounts.
- **Rationale:** The boss, 2027-01-01: by itself, and a question only before big loads.
- **Scenarios:**
  - **S1** Given requests that take less than five minutes together, then they are loaded in the background without a question.
  - **S2** Given more than that, such as a player nobody has loaded yet, then the app asks first, with the number of accounts and the time; the answers are all, a selection, or later. After "Later" a button in the status bar brings the question back.
  - **S3** Given two apps with a key, then no account is loaded by both.
  - **S4** Given it is running, then it can be paused and cancelled, and goes on where it stopped after a restart.
  - **S5** Given an expired key, then the requests stay for the next app with a key, and the app asks for a new key as always.
  - **S6** Given the question was answered with "Later", then it comes again at the next start at the earliest.

### TEAM-007 The same teams and matches for all
- **Status:** draft · **Priority:** MVP · **Since:** —
- **Requirement:** THE SYSTEM SHALL keep teams, players, matches, drafts, champion pools, labels and label rules the same in all apps.
- **Rationale:** The boss, 2026-12-31: "Everyone can edit the list and it is just stored in the central db".
- **Scenarios:**
  - **S1** Given two people change the same thing, then the last change counts, it says who made it and when, and who was overtaken reads it once. One change is one player of a team, one champion of a pool, one label, one rule, or one match.
  - **S2** Given a change without connection, then it is sent later and does not overwrite a newer one.
  - **S3** Given a champion pool, then only its own player can change it, and everybody can see it.
  - **S4** Given something is deleted, then it goes at the others as well and can be brought back for 30 days.
  - **S5** Given an app that joins and has teams already, then a team with the same accounts is the same team, and no other one is lost.

### TEAM-008 Watch the draft live
- **Status:** draft · **Priority:** MVP · **Since:** —
- **Requirement:** WHILE a match is live, THE SYSTEM SHALL show every pick, ban and note in all apps that have it open within 3 seconds.
- **Rationale:** The boss, 2026-12-29: the captain fills in the draft, "and we all can watch it in the tool at live time". All players can add notes.
- **Scenarios:**
  - **S1** Given somebody sets a match live, then the entry "Live" appears for all, with who writes.
  - **S2** Given one person writes the draft, then the others only watch until somebody presses "Write myself"; then it is them, also while the first one is offline. What the first one entered meanwhile is kept as a copy and not mixed in.
  - **S3** Given a note from anybody, then it stands there with the name.
  - **S4** Given the connection is gone, then the page says so and keeps what it has.
  - **S5** Given the match is closed by somebody who watches, then it is closed for them only; when the one who writes ends it, it ends for all.

### TEAM-009 How it stands
- **Status:** draft · **Priority:** MVP · **Since:** —
- **Requirement:** THE SYSTEM SHALL treat the shared database as one more source: in the status bar when it does not work (SET-005), and in the settings with the time of the last exchange and how full it is.
- **Rationale:** SET-005, SET-028.
- **Scenarios:**
  - **S1** Given 80% of the free storage is used, then the owner reads it at the start, once a week.
  - **S2** Given the free hours of the month are used up, then the page says until when only the own copy is there.

### TEAM-010 Delete a person
- **Status:** draft · **Priority:** MVP · **Since:** —
- **Requirement:** WHEN the owner deletes an account from the shared database, THE SYSTEM SHALL remove everything that names it there and in all apps.
- **Rationale:** Riot passes on requests of players to delete their data (ADR-0008). The boss, 2027-01-01: done by the owner with the own login.
- **Scenarios:**
  - **S1** Given the settings on the PC of the owner, then the login of the owner is typed in for this once, and is neither stored nor written into the log.
  - **S2** Given the confirmation, then it names the account and says that this cannot be undone, and that an app that never starts again keeps its copy.
  - **S3** Given matches with other people we know, then the matches stay, without the name of the deleted one.
  - **S4** Given the account is deleted, then no app loads it again: it stands in a list that holds no name.

### TEAM-011 When the apps exchange
- **Status:** draft · **Priority:** MVP · **Since:** —
- **Requirement:** WHILE the app is in front, THE SYSTEM SHALL exchange with the shared database at the start, after it has loaded something, with "Update", and ten minutes after the last time.
- **Rationale:** The boss, 2027-01-01. The database sleeps when nobody asks, and the free plan has 400 hours a month at the smallest size.
- **Scenarios:**
  - **S1** Given the app is in the background or minimised, then it does not ask; back in front it asks when ten minutes have passed.
  - **S2** Given an exchange is running, then the quiet sign of SET-028 says so.
  - **S3** Given a live draft is open, then TEAM-008 holds and not the ten minutes.
  - **S4** Given a fault, then the next try waits longer each time, up to ten minutes, and "Update" asks at once.

## Decided by the boss on 2027-01-01

Refreshed by use (CR-0071) · exchange by itself, with a quiet sign · the draft is written by whoever takes over · a pool is changed only by its player · loading for others without a question when it is short · a person is deleted by the owner with the own login · the personal Riot key is requested and waited for; until then each friend may use an own development key (ADR-0003).

## Still needed

1. From the boss: the one step that makes the tables and the login of the app in Neon. A command does it on the PC of the boss, where the login of the owner is typed in; it never goes through the chat, the repository or the log.
2. OP.GG's answer whether friends may use the interface. Until then the numbers of OP.GG are the only part that is open for friends.
3. Notes during a match (TEAM-008.S3) have no requirement in `matches.md` yet; they come with the live draft.
4. How many hours five apps really use is measured with the first version.

The preview `spec/design/mockups/sharing.html` still shows codes; there are none any more (ADR-0014).

## Order

| Part | Content | Then … |
|---|---|---|
| 1 | The tables and the login, who I am, matches, ranks and requests, how it stands (TEAM-001, 003 to 006, 009, 011) | a friend without a key sees all numbers |
| 2 | Teams, matches, champion pools, labels and rules (TEAM-007) | all five prepare the same match |
| 3 | The live draft (TEAM-008) | everybody watches the draft |
| 4 | Delete a person (TEAM-010) | a request of a player can be met |

The first version for friends is the one with parts 1 and 2. Parts 3 and 4 follow as updates.

## Out of scope

- An own server, regular jobs, chat, a login
- Sharing the complete answers of Riot
