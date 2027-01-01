# How sharing works inside

**State:** 2027-01-01, for TEAM-001 to TEAM-014, after an independent review. Decisions: ADR-0008 (Neon, no own server), ADR-0015 (activation codes). Facts marked with * are from Neon's or PostgreSQL's documentation, read on 2027-01-01; everything else is tried before friends get codes (last section).

## The activation code

`LTP1-` and then, as one text without special characters: the address of the database, its name, the login, its password, and a short check sum, so that a text cut off while copying is noticed before anything is asked. It is kept in a file of its own beside the Riot key, encrypted by Windows (`safeStorage`), never in the data folder.

- Every code is a login of PostgreSQL of its own, `friend_` and random letters, because all logins can see each other's names. All of them belong to one group that holds the rights.
- The password is made on the PC of the owner from 32 random bytes. Neon wants it in plain text* and refuses weak ones*. So that it is in no statement that is counted or listed, it is handed to a function of the database as a parameter. Only the owner may run that function.
- **Blocking** takes the right to log in and the group, and ends open connections, once more after that is valid. Codes are in the group without the right to work as it (`set false`), so even a connection that lives on can do nothing.
- **A new code** is a new password for the same login, so the person keeps name and history. What the login changed in its own settings is reset.
- **At most six connections** for each login, so that one code cannot keep the others and the owner out.
- **Before a code is shown,** the app logs in with it and tries what it may and may not do (TEAM-013). Only then it stands there with "Copy".

## Tables

| Table | Key | Content | A code may |
|---|---|---|---|
| `meta` | one row | random number of this database, version of the tables, the oldest app that may write | read |
| `member` | login | name, the player and accounts the code was made for, blocked since | read |
| `seen` | login | last exchange, version of the app | read, add and change the own row |
| `account` | UUID; region and Riot ID once only | Riot ID and when Riot said so, level, icon, ranks, peaks, mastery, when it was last looked at and how far back | read, add, change the values but not the key |
| `match_part` | Riot's match ID, part, copy | one part of a match as the app uses it, compressed: the players and values, the course, the kills; version of its form | read, add |
| `match_account` | match, account | which of the ten players an account was | read, add |
| `request` | account | asked when and by whom, taken by whom and until when, done when | read, add, change the values but not the key |
| `history` | counter | earlier versions, with who and when | read |
| `entry` | kind, key | everything entered by hand, one row for each thing that is changed as a whole: value, when it was made, deleted since; version | read, add, change the values but not the key; a pool only its own player |

- **Who, when and `changed` are set by a trigger,** from `session_user`, the clock of the database and the number of the running transaction. Codes have no right to write these columns. What a look at Riot finds (level, icon, ranks, mastery, how far back the matches are listed, or that nobody has this name) changes together and only with a newer look. The Riot ID has a time of its own, so that a new name is known to all before the next whole look; one that somebody typed never takes the place of one that Riot said. "Last looked at" is sent as an age and counted back from the clock of the database, never later than now and never earlier than what is there, because a PC with a wrong clock could mark an account as fresh for ever.
- `history` is filled by a second trigger that runs with the rights of the owner. Of an account it keeps a version only when its name or a peak changes; otherwise it would outgrow the matches.
- Rights to change are given for single columns, never for a whole table: with the whole table a code could also lock it against all others*. The default rights of everybody, among them temporary tables, are taken away first. Two things Neon does not let the owner take away: large objects, and connecting to other databases of the same project; the project therefore holds only this one (A-354).
- Riot's player IDs are never shared: they differ from key to key. Accounts are found by region and Riot ID; an app with a key that learns a new name changes it in the row, before it gives a team with this account, and the UUID stays. When another row has that name already, both are one person, and the app goes on with that row.
- The body of a part never holds a name, a player ID, a level or an icon: it is Riot's answer with only the fields the app reads. Who of the ten is one of us is in `match_account`. So the app that takes a match works it out with the same code as the one that loaded it.
- **A part that cannot be read** counts as missing. An app with a key loads the match again and adds the part with the next free copy number. The lowest readable copy counts, so that nobody can replace what is there.
- **An account that is added later** was perhaps in a match that is there already. Without its row in `match_account` the match counts as missing for this account; it is loaded once more, and only the link is added.

## The exchange

First the app looks whether an account has another name at Riot since, here or there, so that a team that names it by the new one means the same account. Then comes what was entered by hand, and then the matches:

1. Take the matches that were added there since the last time, page by page, and then the looks at the accounts: a look says that all matches up to it are here.
2. Give the matches that are new here, and then the looks.

Before a step that asks Riot, the app takes what the others have, if the last exchange is ten minutes old or somebody was added. So nothing is loaded twice (TEAM-004.S2).

**The place** up to which an app has everything is the oldest transaction that was still running when the exchange began (`pg_snapshot_xmin`): everything before it is finished and can be seen*. The next exchange asks for all rows whose `changed` is at this place or after it, sorted by `changed` and key. What is there already in the same version is skipped. So a slow writer is never missed, and a changed row comes again.

- The place is noted only after the rows are stored here, together with the random number of the database. If that differs, or the place lies ahead of the database, the app starts from zero and keeps what it has.
- Steps are small (a few hundred matches), so that the app stays fast and a pause takes effect at once (NFR-PERF-001). Everything read is checked against its form before it is stored (TEAM-013.S4).
- **Nothing impossible is stored:** two players in one place of a match, a start that is still to come, a patch of no season yet, a time beyond the calendar. An account that is in a match already gets no second place in it, and nobody who is in it gives up theirs. What the app cannot store all the same is left out and written to the log, and the rest goes on.
- A copy that cannot be read is noted, and the next app that has the match gives a second one. The first copy that can be read counts.
- Every login gives up on a lock after five seconds, and the app tries again at the next exchange.

**Requests:** taking one is a single change, "mine for ten minutes", which the database refuses while somebody else has it; only whoever has it can say that it is done. Whoever works on it renews that; if the app is closed, it is free again after ten minutes. So two apps never load the same account (TEAM-006.S3).

- A request says what is wanted beside a new look: **every match of the season**, and **the course of each** (gold at 15 minutes), which is loaded for own accounts only. An open request is never made smaller, and its time stays. An app reads the oldest 500 open ones of each person, so that nobody fills the list for all.
- It is **answered** by any look at the account from after the request, whoever had it, once that look covers what was asked for. Whether all courses are there only the app that loads them knows, so that one closes it.
- **Without a key** an app leaves requests in the exchange, after it has taken what is there, for everything that is due by the same rule as with a key (CR-0071). When something becomes due, or is opened, it does not wait for the next ten minutes.
- **With a key** an app also claims the accounts of its own teams this way before it loads them, because the teams are the same for all. What another app has claimed is left to it and comes with an exchange. Own accounts are not claimed: a request for one only makes the own update look at it.
- **A request of somebody else** is loaded by itself when all of them together take at most five minutes; otherwise the app asks. This also holds for accounts of a team that came from somebody else. What the player opens or updates here is their own wish and needs no question, and neither do the newest matches of our own team. When the same account is asked for with more than that, which only happens for the own account of somebody, the question is about the rest.
- **The time** is counted in requests to Riot: four for each account, its matches (5 for one that was looked at, 100 for a new one, 300 for a whole season) and the courses that are missing there.
- An account that no team here has is kept with its matches until 14 days after the last request, so that the next one brings only what is new. It appears on no page.
- While an app has something claimed it exchanges every five minutes, also in the background.

## What is entered by hand

One row of `entry` for each thing that is changed as a whole. `key` is the ID that the thing has in every app; the value is JSON.

| Kind | Key | Value |
|---|---|---|
| `team` | ID of the team | own or enemy, name, when it was entered, captain |
| `player` | ID of the player | team, name, role, substitute, place, accounts as region and Riot ID |
| `match` | ID of the match | everything of SCR-match that is entered: team, day, league, line-up, games with drafts and notes |
| `note` | ID of the enemy team | the notes of the draft preparation |
| `pool` | ID of the player `/` champion | status, role, rating, goal, in the plan since |
| `label` | champion `/` label | yes, no, or taken back |
| `ownLabel`, `rule`, `check` | its ID | as stored |

- **What changed here** is found by comparing: beside each thing the app keeps what it last knew of the shared one. What differs was changed here, at the time its row says; what is gone was deleted here, at the time noted beside it when it was deleted. What the app fills into a match from Riot is no change by hand and keeps the time of the last one (TEAM-007.S11). So no place in the app that writes has to know about sharing. What both knew is forgotten, and everything compared anew, when the database or the player of the code is another one.
- **The last change counts:** a change is sent with its age, and the database counts back from its own clock. A trigger refuses one that is older than what is there and keeps it in `history`. The app then takes the newer one and tells its player once who overtook them. With a change goes the version it was made on: on the newest one it is always accepted, so that a clock that jumps loses nothing.
- **Take before give:** what came is stored, except where something was changed here as well. That is given next, and the database says which of both is newer. How far the app has read is noted only when nothing of it is left over.
- **Deleted** is a time in the row, and the row stays. Bringing back clears it. The 30 days begin when the database hears of it; after them no app offers it any more. What goes with a team (players, notes, whose match it was) is not deleted with it and comes back with it. What was written here about a team that somebody else deleted meanwhile is given before the team goes here. The own team cannot be deleted.
- **A form or a note that stands open** is stored together with what stood there when it was opened. Only what differs from that was changed here and goes on top of what is stored now: in a team field by field and account by account, in a note by place in the text (TEAM-007.S10). Both texts together may be twice as long as one alone; what would be longer still is not stored, and the page says so. The app remembers until it closes which ID a team or a player had before they got the shared one, because what stands open still says that.
- **There is one own team,** and the database refuses a second one.
- **The own team** is put in first by an app that knows the player its code was made for, so that the code and the team mean the same player. Until then the others wait.
- **An app that joins** takes before it gives. Its own team becomes the shared one: players with an account in common are the same and get the ID of the shared one. An enemy team with at least three accounts in common is the same team; for an app that joins it is as it stands there, and for one that was there before the newer of both counts for each player. Everything else stays and is given. Who was in the own team and is nobody in the shared one stands in a team of their own, among the enemy teams. Two apps that had entered the same match before have it twice.
- **The code of somebody else:** when an app was used for another player before (a code for nobody in between changes nothing), or has accounts and none of them is one of this player, it asks first (TEAM-003.S6). With "Yes" the champions that are in its pool only because the player before shared them are taken out.
- **"Me"** is set in every app by its code, with the accounts that the player has in the shared team today. The accounts of this player are the own accounts of that app (TEAM-007.S8), without those that another player of the team has.

## What the free plan allows

1 GB, 100 compute hours (400 at the smallest size) and 5 GB download a month*. About 75 MB for 15,000 matches, by what ADR-0008 measured and an estimate for the kills. An evening of five hours costs about five hours, however many apps are open, because the database never falls asleep between them; every ten minutes or every two makes no difference, and neither does an exchange soon after something was entered by hand (TEAM-011.S5). The danger is one app that stays in front day and night, so 15 minutes without mouse and keyboard count as being in the background (TEAM-011).

## What a code could still do in the wrong hands

It can read everything and add much. At worst it uses up the download or the hours, and the database stands still until the next month, or fills the storage. Without an own server this cannot be prevented. It can also be the first to add a match with wrong numbers, give an account a rank it never had, or say of accounts that they were just looked at.

A stored match cannot be deleted or replaced with it. **What is entered by hand can**, because all of us may: it can delete enemy teams and matches, take the accounts out of players, and overwrite names, notes, labels and rules. That reaches every app with the next exchange. Teams and matches come back with a button for 30 days. Of everything else the version before is kept in `history`, and only the owner can get it out by hand; the app has no button for that. A pool is changed by its own player only.

The repair: block the code, and bring back what it deleted. If that is not enough, make a new Neon project and new codes; the apps then send everything again, as it stands in them.

## What is tried before friends get codes

1. A code made by the function gets through Neon's web driver.
2. Each refusal of TEAM-013, with a real code, among them locking a table and large objects.
3. Blocking: an open connection can do nothing within a minute.
4. Hours of the database on an evening with five apps, simulated.
