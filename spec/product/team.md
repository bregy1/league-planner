# Sharing with friends (`TEAM`)

How do all five see the same teams, matches and numbers, when only one of us has a Riot key?

- **Journeys:** J-07, J-09 · **Screens:** SCR-settings, SCR-shell, SCR-match, a new one for sharing (planned) · **NFRs:** NFR-PRIV-001, NFR-SEC-001, NFR-OFFL-001, NFR-INTL-001 · **Decisions:** ADR-0008 (Neon, no own server), ADR-0015 (activation codes) · **Depends on:** SCOUT, MATCH, POOL

One online database, which every app reaches by itself. It is a cache: every app works everything out itself and keeps a local copy, so the database can be emptied or moved without a loss. Whoever has a Riot key loads, everybody else reads.

**Shared:** matches as the app uses them, ranks, the teams with their players, matches with drafts, notes on them, champion pools with own rating and learning goals, labels and label rules.
**Never shared:** the Riot key, Riot's complete answers, matchup notes marked as private, settings, the AI analysis, public numbers of OP.GG and Lolalytics (every app loads its own, and OP.GG does not prohibit that, ADR-0003).

## Requirements

### TEAM-001 Enter the activation code
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** WHEN the player enters an activation code, THE SYSTEM SHALL check it at the shared database and, when it is accepted, keep it on this PC, so that it is never entered again.
- **Rationale:** ADR-0015. The boss, 2027-01-01: "I give the key or login to my friends manually, it has to be entered in the settings and is stored locally".
- **Scenarios:**
  - **S1** Given a valid code in SCR-settings, then the box "Sharing" says for whom it was made, and the first exchange begins.
  - **S2** Given a text that is no code or only part of one, a code that is refused, or no connection, then the box says which of these it is, and nothing is kept.
  - **S3** Given no code, then the app works alone as before, asks nothing online for sharing, and only the box in the settings mentions it.
  - **S4** Given a stored code, then it is encrypted by Windows, only its last four characters are shown, and it is in no log, in no saved file and in no text for an AI; it can be replaced and removed.
  - **S5** Given the code was blocked meanwhile, then the status bar and the box say so, the local copy stays, and nothing is asked any more until another code is entered.
  - **S6** Given a shared database of a newer version of the app, then the box says that this app has to be updated, and nothing is read or written.
  - **S7** Given the first start, then SCR-setup takes an activation code as well as a Riot key; with a code no key is needed.

### TEAM-003 The code says who I am
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** WHEN a code that was made for a player of our team is accepted, THE SYSTEM SHALL take the accounts of this player as own accounts.
- **Rationale:** A friend enters one text and sees their profile. No account, no Riot key.
- **Scenarios:**
  - **S1** Given an empty app, then the accounts stand in the sidebar, and their numbers appear while the matches are taken.
  - **S2** Given own accounts are there already, then they stay, and only missing ones are added.
  - **S3** Given a code for a name without accounts, then accounts are added by hand as always, also without a Riot key: known ones at once, others with a request (TEAM-005).
  - **S4** Given the code is removed, then nothing is written or read any more, and everything on this PC stays.
  - **S5** Given the box "Sharing", then it says what all of us see and what never leaves this PC.
  - **S6** Given a code for a player while the accounts of this app are those of somebody else, or the code of another player was used here before, then the app asks whether this is that player before anything is stored; with "No" nothing happens.

### TEAM-004 Give and take matches
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** THE SYSTEM SHALL put every ranked and tournament match it loads from Riot into the shared database, and take from there those of the accounts it knows.
- **Rationale:** The same match is loaded from Riot once for all of us. Normal, ARAM and Arena games are for the own reality check only and stay on the PC (A-360).
- **Scenarios:**
  - **S1** Given a match that is there already, then nothing is written a second time.
  - **S2** Given an app with a key, then it asks the shared database first and loads from Riot only what is missing there.
  - **S3** Given 5,000 matches to give for the first time, then it runs in small steps while the app can be used, the box "Sharing" says how far it is, and it goes on after a restart.
  - **S4** Given no connection, then the app works with its own copy and gives and takes later.
  - **S5** Given the numbers of a page, then they are the same on two PCs that have taken everything.
  - **S6** Given the rank, level and mastery of an account, then the newest look counts on every PC, whoever had it, and the highest rank that anybody saw is never lost.
  - **S7** Given a match in the shared database, then it holds no name and no player ID; only the accounts we know are linked to it.

### TEAM-005 Ask for an update
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** WHEN an account is due for a new look and the app has no Riot key that works, THE SYSTEM SHALL leave one update request for it in the shared database.
- **Rationale:** The boss, 2027-01-01: refreshed when opened, "op.gg style"; the own accounts and the own team every two hours. Due is what CR-0071 says (ACC-008, SCOUT-008, SCOUT-051), the same with and without a key.
- **Scenarios:**
  - **S1** Given an account that somebody opens and that was last looked at more than two hours ago, by whomever, then the request is left without a click, and the page shows what there is and how old it is.
  - **S2** Given another app has looked at it within the two hours, then its result is taken and no request is left.
  - **S3** Given a request is there already, then no second one is made, whoever asks.
  - **S4** Given "Update" without a key, then everything new in the shared database is taken, and requests are left for the rest.
  - **S5** Given a request that nobody has answered, then the page says since when it waits.

### TEAM-006 Load for the others
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** WHILE an app has a Riot key that works and there are open requests, THE SYSTEM SHALL load them after its own accounts.
- **Rationale:** The boss, 2027-01-01: by itself, and a question only before big loads.
- **Scenarios:**
  - **S1** Given requests that take less than five minutes together, then they are loaded in the background without a question.
  - **S2** Given more than that, such as a player nobody has loaded yet, then the app asks first, with the number of accounts and the time; the answers are all, a selection, or later. After "Later" a button in the status bar brings the question back.
  - **S3** Given two apps with a key, then no account is loaded by both.
  - **S4** Given it is running, then it can be paused and cancelled, and goes on where it stopped after a restart.
  - **S5** Given an expired key, then the requests stay for the next app with a key, and the app asks for a new key as always.
  - **S6** Given the question was answered with "Later", then it comes again at the next start at the earliest.
  - **S7** Given a player of our team wants more of their own account than the team needs, such as every match of the season, then what the team needs is loaded as always, and only the rest waits for the answer.

### TEAM-007 The same teams and matches for all
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** THE SYSTEM SHALL keep teams, players, matches, drafts, champion pools, labels and label rules the same in all apps.
- **Rationale:** The boss, 2026-12-31: "Everyone can edit the list and it is just stored in the central db". And on 2027-01-01: "I only create the team once and then it is technically shared across my other members. Same goes with enemy teams", and our own team is "to be automatically loaded".
- **Scenarios:**
  - **S1** Given two people change the same thing, then the last change counts, the page of the team or match says who made it and when, and who was overtaken reads that once. One change is one player of a team, one champion of a pool, one label, one rule, or one match.
  - **S2** Given a change without connection, then it is sent later and does not overwrite a newer one.
  - **S3** Given a champion pool, then only its own player can change it, and everybody can see it.
  - **S4** Given something is deleted, then it goes at the others as well, and counts from the moment it was deleted; a team or a match can be brought back for 30 days, by anybody.
  - **S5** Given an app that joins and has teams already, then a team with the same accounts is the same team, and no other one is lost.
  - **S6** Given an empty app and a new activation code, then our own team stands under "Teams" after the first exchange, with its name, players and accounts, as the own team; nobody has to join, accept or import anything.
  - **S7** Given somebody adds an enemy team or a match, then it stands in the other apps with the next exchange, with the numbers that are loaded already.
  - **S8** Given the player a code was made for, then in their app this player is "me", with the own accounts; an account that somebody else adds to this player becomes an own one there, and only they themself take one away.
  - **S9** Given the draft preparation of an enemy team, then its notes are the same for all; the note on a champion in the own pool stays on the PC.
  - **S10** Given the form of a team, or the notes about an enemy, stands open while somebody else changes the same, then only what was changed here is stored on top of theirs, also in the form of a new team of ours while the shared one arrives; where both wrote at the same place, both texts stay: in the notes one below the other, in an answer one behind the other. A team that somebody deleted meanwhile is there again once its form is stored.
  - **S11** Given a game that the app fills in from Riot, then that never overtakes what somebody entered by hand.

### TEAM-008 The draft, live for all
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** WHILE a match is open in several apps, THE SYSTEM SHALL show what one person enters in it in the others within 3 seconds, without a click.
- **Rationale:** The boss, 2026-12-29: the captain fills in the draft, "and we all can watch it in the tool at live time". The boss, 2027-01-01: "if a person enters something, and another client has the same draft open it does live update". One writes at a time, and whoever takes over writes (the boss, 2027-01-01).
- **Scenarios:**
  - **S1** Given somebody sets a match live, then the entry "Live" appears for all.
  - **S2** Given one person enters something in a match, then for the others who have it open the page says who writes, and the draft, the results, the line-up and the games can only be looked at there, until somebody presses "Write myself"; then it is them, also while the one before is offline.
  - **S3** Given nobody writes, because the one who did left the match or was not reachable for a minute, then whoever enters something first writes, without a click before.
  - **S4** Given the connection is gone, then the page of somebody who watches says so and keeps what it has; once it is back, it goes on by itself.
  - **S5** Given the live match is closed by somebody who watches, then it is closed for them only; when the one who set it live or who writes closes it, it is closed for all.
  - **S6** Given somebody took over while the one before was offline and went on entering, then that does not replace what was entered since; the page of the one before says who took over.
  - **S7** Given a note of the draft preparation that several have open, then all of them can write at once, and what one types appears at the others while the cursor and the own text stay (TEAM-007.S10).
  - **S8** Given no code, or nobody else who uses the match, then nothing looks or works differently from before.

### TEAM-009 How it stands
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** THE SYSTEM SHALL treat the shared database as one more source: in the status bar when it does not work (SET-005), and in the settings with the time of the last exchange and how full it is.
- **Rationale:** SET-005, SET-028. Nobody's app knows who the owner is, because that login is not kept, so everybody reads it.
- **Scenarios:**
  - **S1** Given 80% of the free storage is used, then the box "Sharing" says so, and that whoever looks after the database has to make room.
  - **S2** Given the free hours of the month are used up, then the box says that until the next month only the own copy is there.

### TEAM-010 Delete a person
- **Status:** draft · **Priority:** MVP · **Since:** —
- **Requirement:** WHEN the owner deletes an account from the shared database, THE SYSTEM SHALL remove everything that names it there and in all apps.
- **Rationale:** Riot passes on requests of players to delete their data (ADR-0008). The boss, 2027-01-01: done by the owner with the own login.
- **Scenarios:**
  - **S1** Given the part for the owner (TEAM-012), then an account is chosen there; the login of the owner is needed as for the codes.
  - **S2** Given the confirmation, then it names the account and says that this cannot be undone, and that an app that never starts again keeps its copy.
  - **S3** Given matches with other people we know, then the matches stay, without the name of the deleted one.
  - **S4** Given the account is deleted, then no app loads it again: it stands in a list that holds no name.

### TEAM-011 When the apps exchange
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** WHILE the app is in front, THE SYSTEM SHALL exchange with the shared database at the start, after it has loaded something, with "Update", soon after something was entered by hand, and ten minutes after the last time.
- **Rationale:** The boss, 2027-01-01. The database sleeps when nobody asks, and the free plan has 400 hours a month at the smallest size.
- **Scenarios:**
  - **S1** Given the app is in the background or minimised, or mouse and keyboard were not used for 15 minutes, then it does not ask by itself, only around a load from Riot; back in front it asks when ten minutes have passed.
  - **S2** Given an exchange is running, then the quiet sign of SET-028 says so.
  - **S3** Given a live draft is open, then TEAM-008 holds and not the ten minutes.
  - **S4** Given a fault, then the next try waits longer each time, up to ten minutes, and "Update" asks at once.
  - **S5** Given something was entered by hand, then it is sent once nothing more was changed for half a minute, at the latest a minute after that, so that a form or a draft goes as one.

### TEAM-012 Give out and block codes
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** WHEN the login of the owner is typed in, THE SYSTEM SHALL let the owner make an activation code for a person, and block it.
- **Rationale:** ADR-0015. Nobody needs a command or Neon's own pages for it.
- **Scenarios:**
  - **S1** Given the box "Sharing", then a quiet entry "I look after the database" opens the part for the owner; it asks for the login that Neon shows under "Connect", and says that it is not kept.
  - **S2** Given a database without our tables, then they are made once, after a click; given one that has them, then nothing in it is lost.
  - **S3** Given a player of the own team or a free name, then a code is made, tried once against what it may and may not do, and shown once with "Copy", with the hint to send it to this person only; if the trial fails, the code is blocked and the box says what was wrong.
  - **S4** Given the list, then it has each person with the day of the last exchange, "New code", which makes the old one useless, and "Block".
  - **S5** Given somebody is blocked, then their app gets in no more within a minute, all others are untouched, and what they added stays.
  - **S6** Given the part for the owner is closed, the page is left or the app ends, then the login of the owner is forgotten; it is never written to the disk or the log.
  - **S7** Given a wrong login, one of a friend, or an address that is not of Neon, then it says so, and nothing is changed.

### TEAM-013 What a code can do
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** THE SYSTEM SHALL give an activation code only the rights to read, to add and to change what all of us edit.
- **Rationale:** A lost code must do little harm (ADR-0008, ADR-0015).
- **Scenarios:**
  - **S1** Given a code, then deleting, emptying, locking and changing tables and making logins are refused by the database itself.
  - **S2** Given a stored match, then it cannot be changed with a code.
  - **S3** Given the name or a peak of an account, or anything entered by hand, was overwritten, then its earlier version is kept with who and when, and no code can change or remove that.
  - **S4** Given something in the database that is not in the expected form, then it is left out, and the rest works.

### TEAM-014 The hint about the key with an activation code
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** WHILE an app has an activation code and no Riot key that works, THE SYSTEM SHALL say in the status bar that new matches come from the others.
- **Rationale:** Without sharing the hint says "only stored data" (SET-003); with it that would be wrong.
- **Scenarios:**
  - **S1** Given a code and no key at all, then there is no hint, because a friend needs none.
  - **S2** Given a code and a key that has ended, then the status bar says "No valid Riot key, new matches from the others".
  - **S3** Given the shared database cannot be reached either, then it says "No valid Riot key, only stored data".

## Decided by the boss on 2027-01-01

Refreshed by use (CR-0071) · exchange by itself, with a quiet sign · the draft is written by whoever takes over · a pool is changed only by its player · loading for others without a question when it is short · a person is deleted by the owner with the own login · the personal Riot key is requested and waited for; until then each friend may use an own development key (ADR-0003).

## Still needed

1. From the boss: once the login of the owner, typed into the app (TEAM-012). It never goes through the chat, the repository or the log.
2. Notes during a match (TEAM-008.S3) have no requirement in `matches.md` yet; they come with the live draft.
3. How many hours five apps really use is measured with the first version.
4. Blocking a person keeps what they added (A-353). Whether that can be removed as well is asked when it is needed.

The preview `spec/design/mockups/sharing.html` shows the way before ADR-0015; the boxes of TEAM-001 and TEAM-012 are described in `design/screens.md`. How the tables and the exchange look is in `tech/sharing.md`.

## Order

| Part | Content | Then … |
|---|---|---|
| 1a | The tables, the codes and who I am (TEAM-001, 003, 012, 013; CR-0075) | the boss can hand out codes |
| 1b | Matches, ranks and requests, how it stands, the hint about the key (TEAM-004 to 006, 009, 011, 014) | a friend without a key sees all numbers |
| 2 | Teams, matches, champion pools, labels and rules (TEAM-007) | all five prepare the same match |
| 3 | The live draft (TEAM-008) | everybody watches the draft |
| 4 | Delete a person (TEAM-010) | a request of a player can be met |

The first version for friends is the one with parts 1a, 1b and 2. Parts 3 and 4 follow as updates.

## Out of scope

- An own server, regular jobs, chat, a login
- Sharing the complete answers of Riot
