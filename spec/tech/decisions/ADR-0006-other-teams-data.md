# ADR-0006 Games of other teams: same database, clearly apart, deleted after the match

- **Status:** accepted · **Date:** 2026-12-28 · **Revised:** 2026-12-28, see the end
- **Decided by:** the boss, with "Build it" on the mockup · **Prepared by:** Claude, with an architecture and a research agent
- **Affected spec IDs:** SCOUT, LOOK, ACC-013, CNTR-001
- **Supersedes:** — · **Superseded by:** — (the two rows about the pages of the leagues: ADR-0016)

## Context

For the comparison the app needs ranks, mastery and games of five to seven opponents and of the own team mates. Two things must never happen: games of others counting in the own statistics, and own games getting lost when a team is deleted. The first match is in the middle of January 2027.

## Sources

| Need | Source | Note |
|---|---|---|
| Player, rank, mastery | Riot, 3 requests per account | Seconds; a first picture before any game is loaded |
| Ranked games | Riot, the newest 100 of each player | Calculated: 20 games of 7 players in 2 to 4 minutes, 100 in about 16 |
| League games (tournament codes) | Riot's match list has its own type for them | **Not verified.** Public according to Riot (2021), but reported as not found since April 2026. Needs one try with an own account |
| Ranked statistics of a whole season | OP.GG has them in one request | Not used: its terms forbid programs, permission is open, and the season starts anew on 6 January 2027 |
| Names of a team | Typed or pasted. The Alpine League's match page offers an OP.GG link that holds all Riot IDs of a team | The app reads the names from the pasted link and opens no page |
| Prime League | Its site turns programs away | Typed by hand |

## Options for storing

- **A) Same database, other people's accounts marked** (recommended). A match in which both sides played is stored once. Ranks, mastery and the loading queue work for them without a second copy of the code. All reading for own pages has to leave them out; one test compares every own page before and after a team is loaded, and after it is removed.
- **B) Own tables for other people:** the strongest wall, but every query exists twice, and three of the leaks stay because they read the match tables.
- **C) A second database file:** shared matches twice; moving and restoring the data folder would need both files.

**Recommendation (Claude):** A. Reversal cost: medium.

## Decision

A. Accepted with the mockup on 2026-12-28.

## Consequences

- Own accounts always load first. A team loads only while no own update runs, the nearest match day first, about 20 games for everybody before anybody gets 100. No gold at 15 minutes for others.
- **Known traps, each with its own test:** a game of an opponent on a new patch must not start the new season on the own pages; an account that becomes an own one must be checked from the start, or its older games would never be fetched; a link of an own account is never overwritten.
- Changes of the database only add tables and columns. A rebuilt table could take matches with it.
- An enemy team is deleted 14 days after its match day, unless it is kept. Its games go with it, except those an own account or another team played in. ACC-013 ("every fetched match is kept") then holds for own games only.
- Public counter numbers are also loaded for the champions of the team mates, after the own ones. This widens the rule in ADR-0003 and CNTR-001 (only champions of the player's pool), at the same slow pace.
- Riot's rules: several choices with reasons, never one order; no own number for the strength of a player; players who hide their name stay hidden; games are not shown in public.
- **Sources (checked 2026-12-28):** [Riot policies](https://developer.riotgames.com/policies/general), [League rules for apps](https://developer.riotgames.com/docs/lol), [tournament games are readable](https://github.com/RiotGames/developer-relations/issues/511), [they are reported missing](https://github.com/RiotGames/developer-relations/issues/1156), [Alpine League rules](https://www.alpineleague.gg/faq), [foreign keys in SQLite](https://www.sqlite.org/foreignkeys.html)

## Revision of 2026-12-28: archived instead of deleted

Decided by the boss: "We start with keeping anything, and just have teams be archived in 14 days, so the list stays tidy."

- 14 days after its match day an enemy team moves to an archive on the page Teams. Everything loaded for it stays, so the next match against the same team starts with it. "Keep" is no longer needed.
- It is deleted only by hand, with the same rules as before: games of an own account or another team stay.
- An archived team is not loaded without a click.
- **Space:** measured 18 KB per game on the PC with all tables. A team of seven with 100 games each takes at most 13 MB, twenty opponents a year about 250 MB. With the whole season on request (CR-0013) and 800 games each, a team takes about 100 MB, twenty opponents about 2 GB. If that gets too much, the complete answers of Riot can be left out for others: they are 10.8 of the 18 KB.
