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
- **Requirement:** WHEN somebody without a Riot key opens an account that is missing or outdated, THE SYSTEM SHALL leave one update request for it in the shared database.
- **Rationale:** The boss, 2026-12-28: loaded on demand, no regular job.
- **Scenarios:**
  - **S1** Given last checked more than 24 hours ago, then it is outdated; the page shows what there is and how old it is.
  - **S2** Given a match of this team today, then an account is outdated after [NEEDS DECISION: how old may it be on a match day? (a) 1 hour (recommended: one small request for each account), (b) 3 hours, (c) no difference].
  - **S3** Given a request is there already, then no second one is made, whoever asks.

### TEAM-006 Load for the others
- **Status:** draft · **Priority:** MVP · **Since:** —
- **Requirement:** WHEN an app with a Riot key starts and there are open requests, THE SYSTEM SHALL ask whether to load them, with the number of accounts and the time it will take.
- **Rationale:** The boss, 2026-12-28.
- **Scenarios:**
  - **S1** Given the question, then the answers are all, a selection, or later.
  - **S2** Given it is running, then it can be paused and cancelled, and goes on where it stopped after a restart; own accounts come first.
  - **S3** Given two apps with a key, then no account is loaded by both.
  - **S4** Given an expired key, then the app asks for a new one first.
  - **S5** Given more than ten requests have gathered while the app is open, then the question comes again, at most once an hour.

### TEAM-007 The same teams and matches for all
- **Status:** draft · **Priority:** MVP · **Since:** —
- **Requirement:** THE SYSTEM SHALL keep teams, players, matches, drafts, champion pools, labels and label rules the same in all apps.
- **Rationale:** The boss, 2026-12-31: "Everyone can edit the list and it is just stored in the central db".
- **Scenarios:**
  - **S1** Given two people change the same thing, then the last change counts, and it says who made it and when.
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
  - **S2** Given one person writes the draft, then the others only watch until they press "Write myself"; then it is them.
  - **S3** Given a note from anybody, then it stands there with the name.
  - **S4** Given the connection is gone, then the page says so and keeps what it has.

### TEAM-009 How it stands
- **Status:** draft · **Priority:** MVP · **Since:** —
- **Requirement:** THE SYSTEM SHALL say in the status bar whether the shared database works and when it was last asked, and in the settings how full it is.
- **Rationale:** SET-005: it is one more source.
- **Scenarios:**
  - **S1** Given 80% of the free storage is used, then the owner reads it at the start, once a week.
  - **S2** Given the free hours of the month are used up, then the page says until when only the own copy is there.

### TEAM-010 Delete a person
- **Status:** draft · **Priority:** MVP · **Since:** —
- **Requirement:** WHEN the owner deletes an account from the shared database, THE SYSTEM SHALL remove everything that names it there and in all apps.
- **Rationale:** Riot passes on requests of players to delete their data (ADR-0008).
- **Scenarios:**
  - **S1** Given the confirmation, then it names the account and says that this cannot be undone.
  - **S2** Given matches with other people we know, then the matches stay, without the name of the deleted one.

## Needed from the boss before anything is built

1. An account at Neon: opened by the boss on 2026-12-31.
2. To try with it: a login that can read, add and change but not delete (**tried on 2026-12-31, works**, ADR-0014); how many hours five apps use; and what Riot says about a shared database.
3. OP.GG's answer whether friends may use the interface, and an installer (`features.md`, slice 7).

## To settle before it is built

Preview: `spec/design/mockups/sharing.html` (2026-12-31, not seen by the boss yet). Drawing it showed what the requirements above leave open.

1. **No codes any more** (ADR-0014): the preview still shows them.
2. **How often the apps exchange** is not said (TEAM-004). It decides how many of the free hours are used, because the database sleeps when nobody asks. Proposal: at the start, after loading, with "Update", every 10 minutes while the app is in front, and every 2 seconds only during a live draft. The free plan has 100 hours of the size 1, and the project may grow up to size 2 by itself, which would use them up in 50 hours. Held at the smallest size (0.25) they last 400 hours a month, more than 13 a day; this setting has to be made before the friends start.
3. **What one change is** (TEAM-007.S1): proposal: one player of a team, one entry of a pool, one label of a champion, one rule, one match. Who changed something without connection and was overtaken reads it once.
4. **Two people write a live draft** when the first one loses the connection and somebody takes over (TEAM-008). Proposal: the draft of whoever took over counts, the other one is kept as a copy. Closing a live match closes it for the person who does it; only the one who writes ends it for all.
5. **Deleting a person** (TEAM-010): the next load would bring the account back, the list of deleted things has to be emptied of it as well, and an app that never starts again keeps its copy. Proposal: the shared database keeps a list of accounts that nobody loads any more, and the page says what it cannot reach.
6. **"Update" without a Riot key** (TEAM-005): proposal: it takes what is new in the shared database and leaves requests for the rest. After "Later" the question comes back with a button in the status bar (TEAM-006).
7. **Notes during a match** (TEAM-008.S3) have no requirement in `matches.md` yet.

## Out of scope

- An own server, regular jobs, chat, a login
- Sharing the complete answers of Riot
