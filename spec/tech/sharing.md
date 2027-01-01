# How sharing works inside

**State:** 2027-01-01, for TEAM-001 to TEAM-014, after an independent review. Decisions: ADR-0008 (Neon, no own server), ADR-0015 (activation codes). Facts marked with * are from Neon's or PostgreSQL's documentation, read on 2027-01-01; everything else is tried before friends get codes (last section).

## The activation code

`LTP1-` and then, as one text without special characters: the address of the database, its name, the login, its password, and a short check sum, so that a text cut off while copying is noticed before anything is asked. It is kept in a file of its own beside the Riot key, encrypted by Windows (`safeStorage`), never in the data folder.

- Every code is a login of PostgreSQL of its own, `friend_` and random letters, because all logins can see each other's names. All of them belong to one group that holds the rights.
- The password is made on the PC of the owner from 32 random bytes. Neon wants it in plain text* and refuses weak ones*. So that it is in no statement that is counted or listed, it is handed to a function of the database as a parameter. Only the owner may run that function.
- **Blocking** takes the right to log in and the group, and ends open connections. So even a connection that lives on can do nothing.
- **A new code** is a new password for the same login, so the person keeps name and history.
- **Before a code is shown,** the app logs in with it and tries what it may and may not do (TEAM-013). Only then it stands there with "Copy".

## Tables

| Table | Key | Content | A code may |
|---|---|---|---|
| `meta` | one row | random number of this database, version of the tables, the oldest app that may write | read |
| `member` | login | name, the player and accounts the code was made for, blocked since | read |
| `seen` | login | last exchange, version of the app | read, add and change the own row |
| `account` | UUID; region and Riot ID once only | Riot ID, level, icon, ranks, peaks, mastery, when it was last looked at and how far back | read, add, change the values but not the key |
| `match_part` | Riot's match ID, part, copy | one part of a match as the app uses it, compressed: the players and values, the course, the kills; version of its form | read, add |
| `match_account` | match, account | which of the ten players an account was | read, add |
| `request` | account | asked when and by whom, taken by whom and until when, done when | read, add, change the values but not the key |
| `history` | counter | earlier versions, with who and when | read |
| `entry` and more | | comes with part 2 and is designed there: a pool only for its player, what a change was based on, the list of deleted people | |

- **Who, when and `changed` are set by a trigger,** from `session_user`, the clock of the database and the number of the running transaction. Codes have no right to write these columns. "Last looked at" is also the clock of the database, because a PC with a wrong clock could mark an account as fresh for ever.
- `history` is filled by a second trigger that runs with the rights of the owner. Of an account it keeps a version only when its name or a peak changes; otherwise it would outgrow the matches.
- Rights to change are given for single columns, never for a whole table: with the whole table a code could also lock it against all others*. The default rights of everybody, among them temporary tables, are taken away first.
- Riot's player IDs are never shared: they differ from key to key. Accounts are found by region and Riot ID; an app with a key that learns a new name changes it in the row, and the UUID stays.
- Of the ten players of a match only those we know have a name. The others are champion, role and values.
- **A part that cannot be read** counts as missing. An app with a key loads the match again and adds the part with the next copy number; the highest readable copy counts.
- **An account that is added later** was perhaps in a match that is there already. Without its row in `match_account` the match counts as missing for this account; it is loaded once more, and only the link is added.

## The exchange

1. Send what is new here: matches, links, accounts, requests.
2. Take what was added or changed there since the last time, page by page.

**The place** up to which an app has everything is the oldest transaction that was still running when the exchange began (`pg_snapshot_xmin`): everything before it is finished and can be seen*. The next exchange asks for all rows whose `changed` is at this place or after it, sorted by `changed` and key. What is there already in the same version is skipped. So a slow writer is never missed, and a changed row comes again.

- The place is noted only after the rows are stored here, together with the random number of the database. If that differs, or the place lies ahead of the database, the app starts from zero and keeps what it has.
- Steps are small (a few hundred matches), so that the app stays fast and a pause takes effect at once (NFR-PERF-001). Everything read is checked against its form before it is stored (TEAM-013.S4).
- Every app gives up on a lock after a few seconds and tries again at the next exchange.

**Requests:** taking one is a single conditional change, "mine for ten minutes if nobody has it". Whoever works on it renews that; if the app is closed, it is free again after ten minutes. So two apps never load the same account (TEAM-006.S3).

## What the free plan allows

1 GB, 100 compute hours (400 at the smallest size) and 5 GB download a month*. About 75 MB for 15,000 matches, by what ADR-0008 measured and an estimate for the kills. An evening of five hours costs about five hours, however many apps are open, because the database never falls asleep between them; every ten minutes or every two makes no difference. The danger is one app that stays in front day and night, so 15 minutes without mouse and keyboard count as being in the background (TEAM-011).

## What a code could still do in the wrong hands

It can read everything and add much. At worst it uses up the download or the hours, and the database stands still until the next month, or fills the storage. Without an own server this cannot be prevented. What is there cannot be deleted with it, and every app has its own copy. The repair: block the code, or make a new Neon project and new codes; the apps then send everything again.

## What is tried before friends get codes

1. A code made by the function gets through Neon's web driver.
2. Each refusal of TEAM-013, with a real code, among them locking a table and large objects.
3. Blocking: an open connection can do nothing within a minute.
4. Hours of the database on an evening with five apps, simulated.
