# How sharing works inside

**State:** draft of 2027-01-01, for TEAM-001 to TEAM-014. Decisions: ADR-0008 (Neon, no own server), ADR-0015 (activation codes).

## The activation code

`LTP1-` and then, as one text without special characters: the address of the database, its name, the name of the login, its password, and a short check sum, so that a text cut off while copying is noticed before anything is asked. It is kept in a file of its own beside the Riot key, encrypted by Windows (`safeStorage`), never in the data folder.

Every code is a login of PostgreSQL of its own, `friend_` and random letters, because all logins can see each other's names. All of them belong to one group that holds the rights. Blocking takes the right to log in and ends open connections.

## Tables

| Table | Key | Content | A code may |
|---|---|---|---|
| `meta` | name | version of the format, the oldest app that may write | read |
| `member` | login | name, the player and accounts the code was made for, blocked since | read |
| `seen` | login | last exchange, version of the app | read, add and change the own row |
| `account` | UUID; region and Riot ID once only | Riot ID, level, icon, ranks, peaks, mastery, when it was last looked at and how far back | read, add, change |
| `match_part` | Riot's match ID, part, format | one part of a match as the app uses it, compressed: the players and values, the course, the kills | read, add |
| `match_account` | match, account | which of the ten players an account was | read, add |
| `request` | account | asked when and by whom, taken by whom and until when, done when | read, add, change |
| `entry` (part 2) | UUID | a team, a player, a pool entry, a label, a rule, a match with its drafts; deleted since | read, add, change |
| `history` | counter | every earlier version of `account` and `entry`, with who and when | read |

- `history` is filled by a trigger that runs with the rights of the owner, so no code can write, change or leave it out.
- Who wrote something is filled in by the database itself (`current_user`), not by the app.
- Riot's player IDs are never shared: they differ from key to key. Accounts are found by region and Riot ID; an app with a key that learns a new name changes it in the row, and the UUID stays.
- Of the ten players of a match only those we know have a name. The others are champion, role and values.

## The exchange

1. Send what is new here: matches, links, accounts, requests.
2. Take what is new there. Every added row has a counter and the time of the database. Asked is "everything after my last counter", and once more the last two minutes before it, because a slow writer can finish after a faster one; what is there already is skipped.
3. The place is noted only after the rows are stored here, so a break in between repeats and never skips.

Steps are small (a few hundred matches), so that the app stays fast and a pause takes effect at once (NFR-PERF-001). Everything read is checked against its form before it is stored (TEAM-013.S4).

**Requests:** taking one is a single conditional change, "mine for ten minutes if nobody has it". Whoever works on it renews that; if the app is closed, it is free again after ten minutes. So two apps never load the same account (TEAM-006.S3).

## What is tried before friends get codes

1. A login made with plain SQL gets through Neon's web driver.
2. Each refusal of TEAM-013.S1, with a real code.
3. Hours of the database on an evening with five apps, simulated.
4. Blocking: how long an open connection lives on.
