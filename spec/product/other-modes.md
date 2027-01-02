# Normals, ARAM and Arena (`MODE`)

How do I do outside of ranked, what do I practise there, and how much time goes into it?

- **Journeys:** none · **Screens:** SCR-modes, SCR-overview · **NFRs:** NFR-PERF-001, NFR-OFFL-001, NFR-ACC-001, NFR-INTL-001 · **Decisions:** none of its own · **Mockup:** `../design/mockups/other-modes.html` · **Depends on:** ACC, STAT, SCOUT

The boss, 2026-12-30: an overview of normals, ARAM and Arena at the end, now that there is the reality check. They never count in the statistics.

**What is there already:** "Show normals" in the list of games (STAT-034), the loading of these games (ACC-017) up to all that Riot still has (REAL-012), and the hours of each mode in the reality check (REAL-006).

**What the stored games give** (checked in the code and in a real database, 2027-01-02):

| | Normals | ARAM | Arena |
|---|---|---|---|
| Result | win or loss | win or loss | **place**; Riot's "won" is the upper half |
| Champion, K/D/A, duration, day | yes | yes | yes |
| Role, opponent, CS/min | yes | no | no |
| GD@15 | only with one more question for each game | no | no |
| Partner champions | | | yes: whoever of the same game has the same place |

**Arena comes in two sizes:** eight teams of two (queue 1700) and six teams of three (queues 1740 and 1750, and most games today). A third place is good in one and average in the other, so the places of the two are never mixed. The size follows from the players of the game and not from its queue, because Riot adds queues.

## Requirements

### MODE-001 The modes side by side
- **Status:** approved · **Priority:** later · **Since:** —
- **Requirement:** THE SYSTEM SHALL show on SCR-modes for normals, ARAM and Arena the games, the result, the KDA, the time in the game with its share, and the last 10 results of the ticked accounts in the chosen period.
- **Rationale:** The boss, 2026-12-30. Beside ranked it shows how much practice goes elsewhere.
- **Scenarios:**
  - **S1** Given loaded games, then the time of all three stands large at the top, and below it each mode has a row and its five champions with the most games.
  - **S2** Given ranked games since the day of the oldest loaded game of each account, then a pale row "Ranked, same days" has the same numbers, and each share is the part of the time of all four rows together.
  - **S3** Given Arena, then its result is how often the upper half was reached and how often the first place, never called a win rate.
  - **S4** Given two own accounts in the same game, then its time counts once and its result for both.
  - **S5** Given remakes, then they do not count.
  - **S6** Given a mode without a loaded game, then its row says so.
  - **S7** Given one of the last 10 results of normals or ARAM is chosen, then its game opens in a tab (GAME-001); one of Arena shows its place.

### MODE-002 They count nowhere else
- **Status:** approved · **Priority:** later · **Since:** —
- **Requirement:** THE SYSTEM SHALL leave games in normals, ARAM and Arena out of every number, list and advice outside of SCR-modes, except for the list of games with "Show normals" and the reality check.
- **Rationale:** The boss, 2026-12-30: "never count in the statistics by default".
- **Scenarios:**
  - **S1** Given the profile, the champion pool, matchups and advice, when such games are loaded, then none of their numbers changes.
  - **S2** Given SCR-modes, then it says at the top that these games count in no statistic.
- **Depends on:** STAT-034, REAL-002

### MODE-003 Normals: what is practised, and does it arrive in ranked
- **Status:** approved · **Priority:** later · **Since:** —
- **Requirement:** THE SYSTEM SHALL show for normals every champion with its role, games, win rate, KDA, CS/min and last game, and beside it its win rate and games in ranked.
- **Rationale:** In diamond and above normals are for practice. The question is whether a pick is ready for ranked.
- **Scenarios:**
  - **S1** Given a champion with 21 normals and 8 ranked games in the period, then both stand in one row; given none in ranked, then it says "never".
  - **S2** Given more than 8 champions, then the 8 with the most games are shown, and a button shows all.
  - **S3** Given the roles, then each has its games, win rate and share, beside its share in ranked.
  - **S4** Given a champion that was played in several roles, then the one with the most games stands there.

### MODE-004 ARAM: by champion and by label
- **Status:** approved · **Priority:** later · **Since:** —
- **Requirement:** THE SYSTEM SHALL show for ARAM the games and win rate by champion and by the labels of the champions.
- **Rationale:** ARAM hands out champions, so one champion seldom has more than five games. By label, such as Long range or Engage, there are enough to say something.
- **Scenarios:**
  - **S1** Given a champion with two labels, then its games count for both, and the page says that the rows do not add up to all games.
  - **S2** Given a label with fewer than 5 games, then it is not listed.
  - **S3** Given ARAM, then there is no role, no CS/min and no opponent.
- **Depends on:** SCOUT-038

### MODE-005 Arena: places and partners
- **Status:** approved · **Priority:** later · **Since:** —
- **Requirement:** THE SYSTEM SHALL show for Arena the average place, the share of games in the upper half, the first places and how often each place was reached, by own champion and by partner champion.
- **Rationale:** Arena has no lanes and more than two teams, so the place is its number.
- **Scenarios:**
  - **S1** Given games with teams of two and with teams of three, then the page shows one size at a time, at first the one that was played last, and a switch names both with their games.
  - **S2** Given six teams, then the average place stands large at the top with "3.5 is even", and given eight teams with "4.5 is even"; better than that has the colour for good, worse the one for bad.
  - **S3** Given a champion is chosen, then the places and the partner champions show only games with it, and say so; choosing it again shows all.
  - **S4** Given a team of three, then both partners count, each with their champion.
  - **S5** Given a partner, then only the champion is shown, never the name of the player.

### MODE-006 Loading from this page
- **Status:** approved · **Priority:** later · **Since:** —
- **Requirement:** THE SYSTEM SHALL offer on SCR-modes the same loading as in the list of games, and all games that Riot still has.
- **Rationale:** The newest 100 of the three modes together may hold hardly any ARAM. All of them together bring every mode, so there is no loading by mode.
- **Scenarios:**
  - **S1** Given nothing is loaded, then the page offers "Load normals" with the number of games and minutes (ACC-017.S1).
  - **S2** Given it is loading, then the page says how many are there and how long the rest takes, fills by itself, and the loading can be stopped.
  - **S3** Given Riot has more games, then "Load 100 more" and "Get them all" stand there; given it has no more, then neither.
  - **S4** Given no Riot key, then the page says that a key is needed; what is stored stays visible.
- **Depends on:** ACC-017, REAL-012

## Out of scope

- URF and modes that come and go: they stay in the list of games and in the reality check.
- Augments and items in Arena. They could be read from what is stored, as a later idea.
- Advice for these modes, such as what to take in ARAM.
- Normals of a player of a team, and a row for each account.
- GD@15 of normals, because it would double the loading.
