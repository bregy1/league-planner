# Normals, ARAM and Arena (`MODE`)

How do I do outside of ranked, what do I practise there, and how much time goes into it?

- **Journeys:** none · **Screens:** SCR-modes (planned), SCR-reality · **NFRs:** NFR-PERF-001, NFR-OFFL-001, NFR-ACC-001, NFR-INTL-001 · **Decisions:** none of its own · **Mockup:** `../design/mockups/other-modes.html` · **Depends on:** ACC, STAT, REAL, SCOUT

The boss, 2026-12-30: an overview of normals, ARAM and Arena at the end, now that there is the reality check. They never count in the statistics.

**What is there already:** "Show normals" in the list of games (STAT-034), and the loading of the newest 100 games of these modes together for each account (ACC-017). The overview counts what is stored that way.

**What the stored games give** (checked in the code, 2027-01-01):

| | Normals | ARAM | Arena |
|---|---|---|---|
| Result | win or loss | win or loss | **place**; Riot's "won" means the upper half |
| Champion, K/D/A, duration, day | yes | yes | yes |
| Role, opponent, CS/min | yes | no | no |
| GD@15 | only with one more question for each game | no | no |
| Partner champion | | | yes: whoever of the same game has the same place |
| Augments, damage | | | in Riot's stored answer, so far read by nothing |

**Nothing has to be stored in addition.** What costs time is the loading, with 100 questions to Riot in 2 minutes, of which this loading may use 70:

| | Questions | Time |
|---|---|---|
| The newest 100 games of one account, all three modes together | about 103 | about 2 minutes |
| The same for three accounts | about 310 | about 8 minutes |
| 100 games of each mode for one account | about 309 | about 8 minutes |
| 100 of each mode for three accounts | about 930 | about 26 minutes |

## Requirements

### MODE-001 The modes side by side
- **Status:** draft · **Priority:** later · **Since:** —
- **Requirement:** THE SYSTEM SHALL show on SCR-modes for normals, ARAM and Arena the games, the result, the KDA, the time in game with its share, and the last 10 results of the ticked accounts in the chosen period.
- **Rationale:** The boss, 2026-12-30. Beside ranked it shows how much practice goes elsewhere.
- **Scenarios:**
  - **S1** Given loaded games, then the time of all three stands large at the top, written as in REAL-002.S5, and below it each mode has a row.
  - **S2** Given ranked games since the day of the oldest loaded game of each account, then a pale row "Ranked, same days" has the same numbers, and each share is the part of the time of all four rows together.
  - **S3** Given Arena, then its result is the average place and the number of top 4, never a win rate.
  - **S4** Given two own accounts in the same game, then its time counts once and its result for both.
  - **S5** Given remakes, then they do not count.
  - **S6** Given a mode without a loaded game, then its row says so.
- **Depends on:** ACC-017, STAT-034

### MODE-002 They count nowhere else
- **Status:** draft · **Priority:** later · **Since:** —
- **Requirement:** THE SYSTEM SHALL leave games in normals, ARAM and Arena out of every number, list and advice outside of SCR-modes, except for the list of games with "Show normals" and the one line in the reality check.
- **Rationale:** The boss, 2026-12-30: "never count in the statistics by default".
- **Scenarios:**
  - **S1** Given the profile, the champion pool, matchups and advice, when such games are loaded, then none of their numbers changes.
  - **S2** Given SCR-reality, then a line of its own says how much time came in addition in these modes and from how many loaded games; the large number and all sums stay ranked only.
  - **S3** Given SCR-modes, then it says at the top that these games count in no statistic.
- **Depends on:** STAT-034, REAL-002

### MODE-003 Normals: what is practised, and does it arrive in ranked
- **Status:** draft · **Priority:** later · **Since:** —
- **Requirement:** THE SYSTEM SHALL show for normals every champion with role, games, win rate, KDA, CS/min and last game, and beside it the win rate and games with it in ranked.
- **Rationale:** In diamond and above normals are for practice. The question is whether a pick is ready for ranked.
- **Scenarios:**
  - **S1** Given a champion with 21 normals and 8 ranked games in the period, then both stand in one row; given none in ranked, then it says "never".
  - **S2** Given champions with fewer than 10 games, then they stand folded below the others, with their number; if fewer than three have 10, then the first 8 are shown.
  - **S3** Given the roles, then each has games, win rate and its share, beside its share in ranked.
  - **S4** Given GD@15, then this page does not show it, because it would double the loading.

### MODE-004 ARAM: by champion and by label
- **Status:** draft · **Priority:** later · **Since:** —
- **Requirement:** THE SYSTEM SHALL show for ARAM the games and win rate by champion and by the labels of the champions.
- **Rationale:** ARAM hands out champions, so one champion seldom has more than five games. By label, such as Long range or Engage, there are enough to say something.
- **Scenarios:**
  - **S1** Given a champion with two labels, then its games count for both, so the rows do not add up to all games.
  - **S2** Given ARAM, then there is no role, no CS/min and no opponent.
- **Depends on:** SCOUT-038

### MODE-005 Arena: places and partners
- **Status:** draft · **Priority:** later · **Since:** —
- **Requirement:** THE SYSTEM SHALL show for Arena the average place, the share of top 4, the first places and how often each place was reached, by own champion and by partner champion.
- **Rationale:** Arena has no lanes and more than two teams, so the place is its number.
- **Scenarios:**
  - **S1** Given eight teams, then the average place stands large at the top with "4.5 is even"; better than that is green, worse is red.
  - **S2** Given a champion is chosen, then the places and the partner champions show only games with it, and say so; choosing it again shows all.
  - **S3** Given a game of another number of teams, then its upper half counts in the place of top 4, and the page says "upper half".
  - **S4** Given a partner, then only the champion is shown, never the name of the player.

### MODE-006 Load more of one mode
- **Status:** draft · **Priority:** later · **Since:** —
- **Requirement:** WHEN the player chooses "Load 100 more" in one mode, THE SYSTEM SHALL load the next 100 games of this mode for each ticked account after everything that counts.
- **Rationale:** With the newest 100 together, somebody who plays mostly ARAM would hardly see an Arena game.
- **Scenarios:**
  - **S1** Given nothing is loaded, then the page offers "Load normals" as the list of games does (ACC-017), with the number of games and minutes.
  - **S2** Given it is loading, then the page says how many are there and how long the rest takes, fills by itself, and can be stopped.
  - **S3** Given Riot has no more games of this mode, then the button is gone.
  - **S4** Given no Riot key, then the page says that a key is needed; what is stored stays visible.
- **Depends on:** ACC-017

## To decide

These stand in the box "Please decide" of the preview. The text above has the proposals.

1. **Where does it stand?** A page of its own, "Other modes", above the reality check (proposal), as tabs on the profile, or only as a table in the reality check. As tabs, numbers that do not count would stand beside those that do; in the reality check there is no room for champions.
2. **Do the hours count in the reality check?** As a line of their own (proposal), or not at all. Added to the large number they would distort it, because of these modes only the newest games are loaded. REAL-002 and REAL-004 have to change for it.
3. **How many games are loaded?** The newest 100 of all three together, and then 100 more of the mode one wants (proposal, 2 minutes each for every account), or 100 of each at once (8 minutes for each account).

Smaller ones, which Claude decides if nothing is said:

- **Name and colour:** "Other modes" in the lime of the reality check, because neither counts anywhere.
- **Duration of an Arena game:** the whole game counts as time. Whether Riot's number ends when the own team is out has to be tried with a real game.
- **Loading by mode:** Riot's list can be asked by queue. The app does not do it so far, so it has to be tried first.

## Out of scope

- URF and modes that come and go: they stay in the list of games.
- Augments and items in Arena. They could be read from what is stored, as a later idea.
- Advice for these modes, such as what to take in ARAM.
- Normals of guests and of players of a team.
