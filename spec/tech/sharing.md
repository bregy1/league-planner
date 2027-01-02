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
| `account` | UUID; region and Riot ID once only | Riot ID and when Riot said so, level, icon, ranks, peaks, mastery, when it was last looked at and how far back. A rank that was read after that look says how much later (`later`, CR-0097) | read, add, change the values but not the key |
| `match_part` | Riot's match ID, part, copy | one part of a match as the app uses it, compressed: the players and values, the course, the kills; version of its form | read, add |
| `match_account` | match, account | which of the ten players an account was | read, add |
| `request` | account | asked when and by whom, taken by whom and until when, done when | read, add, change the values but not the key |
| `history` | counter | earlier versions, with who and when | read |
| `entry` | kind, key | everything entered by hand, one row for each thing that is changed as a whole: value, when it was made, deleted since; version | read, add, change the values but not the key; a pool only its own player |
| `prompt` | kind, version | how the own AI of everybody is told to answer (CR-0112). Each version stays | read |
| `rating` | random ID | what one of us said about an answer of the AI, never the answer: good or not, two texts, what it was about, the version of the prompt, the model, the language, what the AI wanted to look up | read, add, change rating and texts of the own ones |
| `writer` | ID of the match | who writes it, since when they were last heard of, and who was overtaken since | read, and say what it wants: take, take over, still here, leave |

- **Who, when and `changed` are set by a trigger,** from `session_user`, the clock of the database and the number of the running transaction. Codes have no right to write these columns. What a look at Riot finds (level, icon, ranks, mastery, how far back the matches are listed, or that nobody has this name) changes together and only with a newer look. The Riot ID has a time of its own, so that a new name is known to all before the next whole look; one that somebody typed never takes the place of one that Riot said. "Last looked at" is sent as an age and counted back from the clock of the database, never later than now and never earlier than what is there, because a PC with a wrong clock could mark an account as fresh for ever.
- `history` is filled by a second trigger that runs with the rights of the owner. Of an account it keeps a version only when its name or a peak changes; otherwise it would outgrow the matches.
- Rights to change are given for single columns, never for a whole table: with the whole table a code could also lock it against all others*. The default rights of everybody, among them temporary tables, are taken away first. Two things Neon does not let the owner take away: large objects, and connecting to other databases of the same project; the project therefore holds only this one (A-354).
- Riot's player IDs are never shared: they differ from key to key. Accounts are found by region and Riot ID; an app with a key that learns a new name changes it in the row, before it gives a team with this account, and the UUID stays. When another row has that name already, both are one person, and the app goes on with that row.
- The body of a part never holds a name, a player ID, a level or an icon: it is Riot's answer with only the fields the app reads. Who of the ten is one of us is in `match_account`. So the app that takes a match works it out with the same code as the one that loaded it.
- **A part that cannot be read** counts as missing. An app with a key loads the match again and adds the part with the next free copy number. The lowest readable copy counts, so that nobody can replace what is there.
- **An account that is added later** was perhaps in a match that is there already. Without its row in `match_account` the match counts as missing for this account; it is loaded once more, and only the link is added.

**One step behind:** an app goes on with a database that lacks only its newest tables, leaves out what needs them and says so in the settings (TEAM-001.S8). `NEEDED_STEPS` in `tables.ts` is the lowest number it goes on with. The owner brings the tables up to date once; apps of before do not mind the new ones.

## The exchange

First the app looks whether an account has another name at Riot since, here or there, so that a team that names it by the new one means the same account. Then comes what was entered by hand, and then the matches:

1. Take the matches that were added there since the last time, page by page, and then the looks at the accounts: a look says that all matches up to it are here.
2. Give the matches that are new here, and then the looks.

At the end come the ratings of AI answers and the prompts, by a place of their own. They wait for the next whole exchange, because nobody needs them within seconds. A rating that is taken back stays as a row that says so, because a code deletes nothing.

Before a step that asks Riot, the app takes what the others have, if the last exchange is ten minutes old or somebody was added. So nothing is loaded twice (TEAM-004.S2).

**The place** up to which an app has everything is the oldest transaction that was still running when the exchange began (`pg_snapshot_xmin`): everything before it is finished and can be seen*. The next exchange asks for all rows whose `changed` is at this place or after it, sorted by `changed` and key. What is there already in the same version is skipped. So a slow writer is never missed, and a changed row comes again.

- The place is noted only after the rows are stored here, together with the random number of the database. If that differs, or the place lies ahead of the database, the app starts from zero and keeps what it has.
- Steps are small (a few hundred matches), so that the app stays fast and a pause takes effect at once (NFR-PERF-001). Everything read is checked against its form before it is stored (TEAM-013.S4).
- **Nothing impossible is stored:** two players in one place of a match, a start that is still to come, a patch of no season yet, a time beyond the calendar. An account that is in a match already gets no second place in it, and nobody who is in it gives up theirs. What the app cannot store all the same is left out and written to the log, and the rest goes on.
- A copy that cannot be read is noted, and the next app that has the match gives a second one. The first copy that can be read counts.
- Every login gives up on a lock after five seconds, and the app tries again at the next exchange.

**The whole exchange** comes at the start, after a load, with "Update" and every ten minutes while somebody uses the app. What was entered by hand does not wait for it:

### The short look

It takes and gives only what is entered by hand, with the live match and who writes which match (TEAM-008, TEAM-011).

- **When:** every 15 seconds while the app is in front and was used in the last 15 minutes, every 2 seconds while a match or a draft preparation is open in front. For the live match that goes on without mouse and keyboard, and beside another program as long as the window is not minimised, for at most 3 hours. In the background it asks nothing.
- **What was entered here** goes with a look 5 seconds after the last change, 1 second after it while a match or a preparation is open, and at the latest 10 seconds after the first, also when the app is in the background by then. Only such a look compares everything that stands here.
- **A look that finds nothing is two small statements:** the place together with everybody who writes, and the rows of `entry` from the last place on. Nothing is stored then.
- **One connection stays open** while looks follow each other, and closes 25 seconds after the last one. Whether app, tables and code fit together is asked when it opens, and again after ten minutes.
- **A look and a whole exchange never run at the same time.** The exchange waits for the look, closes its connection, and does what it would have done. While a long one runs, such as the first of an app with many matches, nobody sees the draft of the others move.
- **After a fault** the next look comes after 5 and 15 seconds, then 1, 2, 5 and 10 minutes. "Update" and "Write myself" ask at once. When a look comes through again, a whole exchange that had failed follows at once.
- It shows no sign, and "last exchange" in the settings stays the one of the whole exchange.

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
| `team` | ID of the team | own or enemy, name, when it was entered, captain, what the leagues call it (`pages`) |
| `player` | ID of the player | team, name, role, substitute, place, accounts as region and Riot ID |
| `match` | ID of the match | everything of SCR-match that is entered: team, day, when it begins (`startsAt`), league, line-up, games with drafts and notes; and what its page at the league said last (`page`) |
| `note` | ID of the enemy team | the notes of the draft preparation |
| `pool` | ID of the player `/` champion | status, role, rating, goal, in the plan since |
| `label` | champion `/` label | yes, no, or taken back |
| `ownLabel`, `rule`, `check` | its ID | as stored |
| `check` | always `alpine` | when one of us looked at the Alpine League, for which team, and whether it refused or did not know the team. Older apps do not read it |
| `live` | always `live` | ID of the match that is live. Deleted: none is |

- **Parts that came later** (`pages`, `startsAt`, `page`) are missing in what an older app sends. Missing means not known, so a newer app keeps its own and gives it again (IMP-001, IMP-008); another date keeps the time of day. The update that brings such parts makes the app read those entries once more from the beginning, because it took them without until then (A-472, `drizzle/0034_leagues.sql`).
- **What changed here** is found by comparing: beside each thing the app keeps what it last knew of the shared one. What differs was changed here, at the time its row says; what is gone was deleted here, at the time noted beside it when it was deleted. What the app fills into a match from Riot is no change by hand and keeps the time of the last one (TEAM-007.S11). So no place in the app that writes has to know about sharing. What both knew is forgotten, and everything compared anew, when the database or the player of the code is another one.
- **The last change counts:** a change is sent with its age, and the database counts back from its own clock. A trigger refuses one that is older than what is there and keeps it in `history`. The app then takes the newer one and tells its player once who overtook them. With a change goes the version it was made on: on the newest one it is always accepted, so that a clock that jumps loses nothing.
- **Take before give:** what came is stored, except where something was changed here as well. That is given next, and the database says which of both is newer. How far the app has read is noted only when nothing of it is left over.
- **The history** keeps the version before when somebody else wrote it, or when it is older than five minutes. So what one person enters one after the other is one change (A-376), and a draft that is sent with every champion does not fill the storage.
- **A note** that was written without knowing the newest one is given back. The app puts both together by their place in the text, as for a form that stands open, and sends that (TEAM-008.S7).
- **The live match** is closed for all by whoever set it live or writes it. Somebody else closes it only on their own PC: the app then knows that it is still live for the others, and says nothing to them (TEAM-008.S5).
- **Deleted** is a time in the row, and the row stays. Bringing back clears it. The 30 days begin when the database hears of it; after them no app offers it any more. What goes with a team (players, notes, whose match it was) is not deleted with it and comes back with it. What was written here about a team that somebody else deleted meanwhile is given before the team goes here. The own team cannot be deleted.
- **A form or a note that stands open** is stored together with what stood there when it was opened. Only what differs from that was changed here and goes on top of what is stored now: in a team field by field and account by account, in a note by place in the text (TEAM-007.S10). Both texts together may be twice as long as one alone; what would be longer still is not stored, and the page says so. The app remembers until it closes which ID a team or a player had before they got the shared one, because what stands open still says that.
- **There is one own team,** and the database refuses a second one.
- **The own team** is put in first by an app that knows the player its code was made for, so that the code and the team mean the same player. Until then the others wait.
- **An app that joins** takes before it gives. Its own team becomes the shared one: players with an account in common are the same and get the ID of the shared one. An enemy team with at least three accounts in common is the same team; for an app that joins it is as it stands there, and for one that was there before the newer of both counts for each player. Everything else stays and is given. Who was in the own team and is nobody in the shared one stands in a team of their own, among the enemy teams. Two apps that had entered the same match before have it twice.
- **The code of somebody else:** when an app was used for another player before (a code for nobody in between changes nothing), or has accounts and none of them is one of this player, it asks first (TEAM-003.S6). With "Yes" the champions that are in its pool only because the player before shared them are taken out.
- **"Me"** is set in every app by its code, with the accounts that the player has in the shared team today. The accounts of this player are the own accounts of that app (TEAM-007.S8), without those that another player of the team has.

## Who writes a match

One row of `writer` for each match. The app only says what it wants, and a trigger makes of it who writes, with the clock of the database:

| Wish | When | What happens |
|---|---|---|
| take | the first thing is entered by hand | it writes when nobody does, or when whoever did was not heard of for 60 seconds |
| take over | "Write myself" | it writes, whoever did before |
| still here | every 10 seconds while the match is open there | the time is renewed, if it still writes |
| leave | the match is left | nobody writes |

- **Opening a match takes nothing,** and neither does a change in the list of the matches or what comes from Riot.
- **A match is changed only by whoever writes it.** The trigger of `entry` refuses a change of anybody else, keeps it in `history`, and says who writes. The app then takes what is there and tells its player once (A-377). While nobody writes, the last change counts as for everything else.
- **Somebody who was overtaken** is remembered in the row until they write again. Without knowing the newest version they cannot change the match, also when nobody writes it any more. So what was entered offline never replaces what came after the takeover (TEAM-008.S6).
- **Before an app that was cut off asks to write,** it gives what was entered meanwhile. So that is judged as what it is: entered without knowing what the others did.
- **Without a connection** "Write myself" opens the match only on the own PC. Once the connection is back, the app asks to take it, not to take it over (A-378).
- **What the app finds at Riot** for a match that somebody else writes is filled in by the app of whoever writes, or here once nobody does (A-379).

## What the free plan allows

1 GB, 100 compute hours (400 at the smallest size) and 5 GB download a month*. About 75 MB for 15,000 matches, by what ADR-0008 measured and an estimate for the kills. An evening of five hours costs about five hours, however many apps are open, because the database never falls asleep between them; how often they ask makes no difference then. The danger is one app that stays in front day and night, so 15 minutes without mouse and keyboard count as being in the background (TEAM-011).

**What the short look costs:**

- **Hours:** the database falls asleep five minutes after the last statement*. With a look every 15 seconds it is awake as long as anybody has the app in front and uses it. With an exchange every ten minutes, one app alone let it sleep half of that time. 400 hours a month are 13 a day, with the hours of several people at the same time counted once. Five people who use the app two hours a day each, one after the other, need 300.
- **A live match** without mouse and keyboard, or beside another program, adds at most 3 hours.
- **More than 400 hours** (read on 2027-01-01): Neon's paid plan has no base fee, $0.106 for a compute hour and $0.35 for a GB a month. 600 hours at the smallest size are 150 compute hours, about $16 a month ([prices](https://neon.com/pricing)). The ways before that: look less often while no match is open, so that the database can sleep. Another provider without counted hours is Aiven from $5 a month ([prices](https://aiven.io/pricing)), which needs another driver. Supabase's free plan has 500 MB and pauses after a week with little use ([pausing](https://supabase.com/docs/guides/platform/free-project-pausing)).
- **Download:** a look that finds nothing brings less than 1 kB (estimated, not measured). Every 2 seconds that is under 2 MB an hour for each app, every 15 seconds under 0.25 MB. Five apps with a match open for five hours need about 45 MB; 30 such evenings would be 1.4 of the 5 GB.
- **A change in a draft** brings the whole match once to everybody who watches: a few kB, and about 30 kB for the longest. A draft of 20 entries with four who watch is about 0.5 MB.

## What a code could still do in the wrong hands

It can read everything and add much. At worst it uses up the download or the hours, and the database stands still until the next month, or fills the storage. Without an own server this cannot be prevented. It can also be the first to add a match with wrong numbers, give an account a rank it never had, or say of accounts that they were just looked at.

A stored match cannot be deleted or replaced with it. **What is entered by hand can**, because all of us may: it can delete enemy teams and matches, take the accounts out of players, and overwrite names, notes, labels and rules. That reaches every app with the next exchange. Teams and matches come back with a button for 30 days. Of everything else the version before is kept in `history`, and only the owner can get it out by hand; the app has no button for that. A pool is changed by its own player only.

The repair: block the code, and bring back what it deleted. If that is not enough, make a new Neon project and new codes; the apps then send everything again, as it stands in them.

## What is tried before friends get codes

1. A code made by the function gets through Neon's web driver.
2. Each refusal of TEAM-013, with a real code, among them locking a table and large objects.
3. Blocking: an open connection can do nothing within a minute.
4. Hours and download of the database on an evening with five apps and a match open, simulated. The numbers of the short look above are estimates until then.
5. The short look over Neon's web driver: one connection that stays, also after the PC was asleep.
