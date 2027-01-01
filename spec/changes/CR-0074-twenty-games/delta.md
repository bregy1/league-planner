# Delta of CR-0074

## ADDED

None.

## MODIFIED

### STAT-040 Strength, weakness or even
- **Status:** approved · **Priority:** MVP · **Since:** CR-0067
- **Requirement:** THE SYSTEM SHALL call a measure a strength or a weakness only when its distance to the lane opponents is large enough and holds, and else say "even" or "few games".
- **Rationale:** Tested on about 20,000 pairs of lane opponents: of the statements from 20 games in one role 87% were confirmed by the other games of the same player, from 40 games 88% (`notes/2026-12-31-strengths.md`). The distance has to be larger with fewer games, so there are fewer statements, not worse ones. The boss, 2027-01-01: "make the threshold 20 games".
- **Scenarios:**
  - **S1** Given the measures, then they are: lane clearly won, early takedowns, CS at 10, solo kills · CS per minute after 10 · vision score per minute, control wards, wards cleared · deaths, kill participation; in the groups Lane, Mid to late, Vision and Fights.
  - **S2** Given a role in which a measure says nothing, then it is not in the list: CS for support, solo kills for jungle and support.
  - **S3** Given 20 games or more, when the average difference in one game is at least 0.15 of the usual spread of this role, is at least 2.5 times as large as its own uncertainty, and has the same sign with at least 0.10 when won and lost games count the same, then it is a strength or a weakness.
  - **S4** Given 20 games or more and one of these is not met, then the measure is "even".
  - **S5** Given fewer than 20 games with this measure, then it says "few games", with no verdict and no worth.
  - **S6** Given a measure, then its row has my average, theirs, where the difference lies with its likely range, what it is worth in win rate points, and the verdict as a word, not only as a colour.
  - **S7** Given fewer deaths than the opponents, then this is ahead, as everywhere a higher place is better.
  - **S8** Given the last 30 games and at least 30 before them, then a weakness says "better", "worse" or "no clear change" against the games before.
  - **S9** Given solo kills, then the number beside mine is what is usual in this role, and the row says "usual in this role" and not "opponents", because the solo kills of the one opponent say nothing about the lane.
  - **S10** Given stored games that are still to be gone through after an update of the app, then the page says how many are left, and its numbers grow by themselves.
- **Depends on:** STAT-039

### STAT-041 Work on this first
- **Status:** approved · **Priority:** MVP · **Since:** CR-0067
- **Requirement:** THE SYSTEM SHALL name at the top of the page up to three weaknesses, the one worth most in win rate first, each as a call in one line.
- **Rationale:** The boss, 2026-12-31: "player can have a look and see what he should improve."
- **Scenarios:**
  - **S1** Given weaknesses, then their order is the distance times the win rate points of the measure, of which at most 15 count, because a loser also dies more and farms less.
  - **S2** Given the first one, then it is large, with my number, theirs, its worth, the number of games and how it changed; the others are smaller.
  - **S3** Given no weakness, then the box says "Nothing stands out", names the lowest measure and says that it is within luck.
  - **S4** Given fewer than 20 games in the role, then it says how many are missing, and offers all stored games and another role, each only if it has 20 games or more there.
- **Depends on:** STAT-040

### STAT-043 Your champions compared
- **Status:** approved · **Priority:** MVP · **Since:** CR-0067
- **Requirement:** THE SYSTEM SHALL show on SCR-strengths the measures of the role for each champion with 20 games or more, and on request for every champion, with the verdict of STAT-040.
- **Rationale:** Tells a habit from a problem with one champion.
- **Scenarios:**
  - **S1** Given CS at 10 is a weakness on Ahri and Viktor and not on Sylas, then the cells of the first two are marked and that of Sylas is not; a word or a sign says it, not only the colour.
  - **S2** Given a champion with fewer than 20 games that is shown on request, then its row is grey, without a verdict, and its number of games stands there as for the others.
  - **S3** Given a champion in the table is activated, then its page opens (STAT-015).
  - **S4** Given a narrow window, then the table can be moved sideways and the names stay.
  - **S5** Given the choice "From 20 games" or "All" at the head of the box, then it starts with the first one; "All" adds every champion played in this role, and the choice stays until the page is left.
  - **S6** Given no champion has 20 games, then the line above the table says so, and the choice is there all the same.
  - **S7** Given every champion has 20 games or more, then there is no choice, because it would change nothing.
- **Depends on:** STAT-040

### STAT-044 Ganked and solo killed
- **Status:** approved · **Priority:** MVP · **Since:** CR-0067
- **Requirement:** THE SYSTEM SHALL show on SCR-strengths how often the player dies before minute 15 to a kill with the enemy jungler and to one enemy alone, when, and in which half of the map, compared with the lane opponents.
- **Rationale:** The boss, 2026-12-31: "you get ganked a lot", "you get solokilled a lot".
- **Scenarios:**
  - **S1** Given a death before 15:00, when the enemy jungler is the killer or helped, then it counts as ganked; when one enemy who is not the jungler killed without help, as solo killed; every other death counts as neither.
  - **S2** Given a jungler as the player, then only "solo killed" is there, by anyone, and "ganked" is not.
  - **S3** Given games with stored kills, then both have deaths per game, those of the lane opponents beside it, deaths per minute from 1 to 14, the share in the own and the enemy half, and the places of the newest 100 games on a map.
  - **S4** Given 20 games or more with stored kills, then "more than the opponents", "fewer" or "even" follows the rule of STAT-040.S3, with the spread of the own games, because nobody has measured the usual one; it is never part of "Work on this first", because its worth is not known.
  - **S5** Given games without stored kills, then the box says from how many of the games it is, and offers to load the others with their number and the time it takes.
  - **S6** Given the button, then the kills of these games are asked from Riot, one request each, newest first, only games of the last year, with the lowest rank among all loading; it can be stopped, goes on after a restart, and nothing else of these games changes.
  - **S7** Given Riot has no course of a game any more, then it is not asked for again, and the box does not offer it any longer; it says how many these are, together with those older than a year, and nothing else counts among them.
  - **S8** Given the account is removed from the app, then its games that are still to come are not asked for any more, unless another account or a player of a team has them too.
  - **S9** Given stored courses that the app has not gone through yet, then the box says that it is still counting, and neither offers them nor calls them gone.
  - **S10** Given games that were asked for, when other loading goes first, also right after a start, then the box says that it is waiting, and never that it failed.
- **Depends on:** ACC-012, ACC-014, ACC-018, STAT-039

### SCOUT-050 Strengths of the whole team
- **Status:** approved · **Priority:** MVP · **Since:** CR-0067
- **Requirement:** THE SYSTEM SHALL show for a team the measures of STAT-040 of its five players side by side, each in their role in the team.
- **Rationale:** Before a match day: who needs what. Chosen by the boss on 2026-12-31.
- **Scenarios:**
  - **S1** Given a team on SCR-teams, when "Strengths" is chosen beside "Face-off", then the table opens, with one row for each of the five roles: player, games, the measures, and what to work on first.
  - **S2** Given a measure that is behind for more than one player, then a line above the table names every such measure with its players.
  - **S3** Given a player with fewer than 20 games in the role, then the row says how many are missing and has no verdict; while stored games of this player are still to go through, it says that in place of the number, and the line above the table says that it is not finished.
  - **S4** Given a measure that is not measured in a role, then its cell has a dot, which the key below explains.
  - **S5** Given a name is activated, then the strengths of this player open (STAT-039.S4).
  - **S6** Given an enemy team, then the same table is there for it, and the last column is called "Weak spot".
- **Depends on:** STAT-040, STAT-041, SCOUT-001

## REMOVED

None.
