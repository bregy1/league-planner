# Delta of CR-0067

## ADDED

### STAT-039 The page Strengths
- **Status:** approved · **Priority:** MVP · **Since:** CR-0067
- **Requirement:** THE SYSTEM SHALL have a page "Strengths" (`nav.strengths`) in place of Statistics, which compares the player with the direct lane opponents of the same games, one role at a time.
- **Rationale:** The boss, 2026-12-31: "a general strengths and weaknesses". Another role has other numbers, so they are never mixed.
- **Scenarios:**
  - **S1** Given games in four roles, then the role with the most games is chosen at first, and each role stands there with its number of games.
  - **S2** Given another role, queue tab or season, then every box of the page counts exactly those games.
  - **S3** Given several ticked accounts, then their games are counted together, and the head of each box carries the mark of STAT-037.S8.
  - **S4** Given the profile of a player of a team, then "Strengths" stands beside "Profile" there, and shows the same page for them with their own ticks, queue and season.
  - **S5** Given a game that Riot names no role or no lane opponent for, then it does not count here.
  - **S6** Given no counted game, then the page says so as STAT-006 does; given games match the filters but none of them has a lane opponent, then it says that, without a button that changes nothing.
- **Depends on:** STAT-001, STAT-002, STAT-032, STAT-036, STAT-037, SCOUT-037

### STAT-040 Strength, weakness or even
- **Status:** approved · **Priority:** MVP · **Since:** CR-0067
- **Requirement:** THE SYSTEM SHALL call a measure a strength or a weakness only when its distance to the lane opponents is large enough and holds, and else say "even" or "few games".
- **Rationale:** Tested on about 20,000 pairs of lane opponents: 91% of such statements from one half of a player's games were confirmed by the other half (`notes/2026-12-31-strengths.md`).
- **Scenarios:**
  - **S1** Given the measures, then they are: lane clearly won, early takedowns, CS at 10, solo kills · CS per minute after 10 · vision score per minute, control wards, wards cleared · deaths, kill participation; in the groups Lane, Mid to late, Vision and Fights.
  - **S2** Given a role in which a measure says nothing, then it is not in the list: CS for support, solo kills for jungle and support.
  - **S3** Given 40 games or more, when the average difference in one game is at least 0.15 of the usual spread of this role, is at least 2.5 times as large as its own uncertainty, and has the same sign with at least 0.10 when won and lost games count the same, then it is a strength or a weakness.
  - **S4** Given 40 games or more and one of these is not met, then the measure is "even".
  - **S5** Given fewer than 40 games with this measure, then it says "few games", with no verdict and no worth.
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
  - **S4** Given fewer than 40 games in the role, then it says how many are missing, and offers all stored games and another role, each only if it has 40 games or more there.
- **Depends on:** STAT-040

### STAT-042 What you struggle against
- **Status:** approved · **Priority:** MVP · **Since:** CR-0067
- **Requirement:** THE SYSTEM SHALL list on SCR-strengths the lane opponents the player does worst against, and below them the three best ones.
- **Rationale:** The boss, 2026-12-31: "what do u struggle the most against".
- **Scenarios:**
  - **S1** Given opponents met five times or more, then they are sorted by record and gold lead at 15 minutes together, each pulled to the average of the player the more, the fewer games there are.
  - **S2** Given a row, then it has won and lost games, the distance to the own win rate and the gold difference at 15 minutes.
  - **S3** Given a champion in the list is activated, then SCR-counter opens with it as the enemy, in this role.
  - **S4** Given no opponent was met five times, then a sentence says so.
  - **S5** Given opponents met five times or more, of whom none is worse or better in record and gold together, then a sentence says just that, and not that they are close to the average.
- **Depends on:** STAT-009, STAT-039, CNTR-005

### STAT-043 Your champions compared
- **Status:** approved · **Priority:** MVP · **Since:** CR-0067
- **Requirement:** THE SYSTEM SHALL show on SCR-strengths the measures of the role for each champion with 20 games or more, with the verdict of STAT-040.
- **Rationale:** Tells a habit from a problem with one champion.
- **Scenarios:**
  - **S1** Given CS at 10 is a weakness on Ahri and Viktor and not on Sylas, then the cells of the first two are marked and that of Sylas is not; a word or a sign says it, not only the colour.
  - **S2** Given a champion with 20 to 39 games, then its row is grey, without a verdict.
  - **S3** Given a champion in the table is activated, then its page opens (STAT-015).
  - **S4** Given a narrow window, then the table can be moved sideways and the names stay.
- **Depends on:** STAT-040

### STAT-044 Ganked and solo killed
- **Status:** approved · **Priority:** MVP · **Since:** CR-0067
- **Requirement:** THE SYSTEM SHALL show on SCR-strengths how often the player dies before minute 15 to a kill with the enemy jungler and to one enemy alone, when, and in which half of the map, compared with the lane opponents.
- **Rationale:** The boss, 2026-12-31: "you get ganked a lot", "you get solokilled a lot".
- **Scenarios:**
  - **S1** Given a death before 15:00, when the enemy jungler is the killer or helped, then it counts as ganked; when one enemy who is not the jungler killed without help, as solo killed; every other death counts as neither.
  - **S2** Given a jungler as the player, then only "solo killed" is there, by anyone, and "ganked" is not.
  - **S3** Given games with stored kills, then both have deaths per game, those of the lane opponents beside it, deaths per minute from 1 to 14, the share in the own and the enemy half, and the places of the newest 100 games on a map.
  - **S4** Given 40 games or more with stored kills, then "more than the opponents", "fewer" or "even" follows the rule of STAT-040.S3, with the spread of the own games, because nobody has measured the usual one; it is never part of "Work on this first", because its worth is not known.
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
  - **S3** Given a player with fewer than 40 games in the role, then the row says how many are missing and has no verdict; while stored games of this player are still to go through, it says that in place of the number, and the line above the table says that it is not finished.
  - **S4** Given a measure that is not measured in a role, then its cell has a dot, which the key below explains.
  - **S5** Given a name is activated, then the strengths of this player open (STAT-039.S4).
  - **S6** Given an enemy team, then the same table is there for it, and the last column is called "Weak spot".
- **Depends on:** STAT-040, STAT-041, SCOUT-001

## MODIFIED

### STAT-007 Filter by period, queue and role
- **Status:** approved · **Priority:** MVP · **Since:** CR-0003
- **Requirement:** WHEN the player changes a filter, THE SYSTEM SHALL show all numbers of the page for exactly the games that match: by period and queue on SCR-overview, by period, queue and role on SCR-strengths and SCR-champion.
- **Rationale:** J-02, feature map: a page never applies a filter it does not show.
- **Scenarios:**
  - **S1** Given the app has just started, then the filters are "Season" and "All"; SCR-champion counts all roles, and SCR-strengths the role with the most games.
  - **S2** Given 6 solo and 4 flex games, when "Solo" is chosen, then every number on the page is that of the 6 solo games.
  - **S3** Given "30 days" is chosen, then a game that started 29 days ago counts and one that started 31 days ago does not; "60 days" and "All games" work the same way.
  - **S4** Given "Solo" is chosen on SCR-overview, when the player opens SCR-strengths or SCR-champion, then "Solo" is still chosen there.
  - **S5** Given "Mid" is chosen on SCR-strengths, when the player opens SCR-overview, then it counts all roles; back on SCR-strengths "Mid" is still chosen.
  - **S6** Given ticked accounts with games, none of which matches the filters, then `stat.empty.filtered` says so and offers to show all games.
- **Depends on:** STAT-001

### STAT-015 Open the page of a champion
- **Status:** approved · **Priority:** MVP · **Since:** CR-0004
- **Requirement:** WHEN the player activates one of their own champions in a table, THE SYSTEM SHALL open SCR-champion for it in place, with a way back to where the player came from.
- **Rationale:** Boss, 2026-12-28: graphs only per champion, when looking at its details.
- **Scenarios:**
  - **S1** Given SCR-overview, when a champion is activated under "Most played" or as own champion in the recent games, then its page opens.
  - **S2** Given SCR-strengths, when a champion is activated under "Your champions compared", then its page opens.
  - **S3** Given the page of a champion, then the sidebar still marks the page it was opened from and gets no entry of its own, and "Back" leads there as it was left.
  - **S4** Given only the keyboard, then every own champion in these tables can be reached and opened.

### STAT-017 Hardest and best matchups
- **Status:** approved · **Priority:** MVP · **Since:** CR-0004
- **Requirement:** THE SYSTEM SHALL list on SCR-champion the opponents the player met with this champion, with games, wins, losses, win rate and gold difference at 15 minutes, once with the hardest and once with the best first, for the kind of opponent the player chooses: lane opponent, enemy jungler, any enemy or duo.
- **Rationale:** Boss, 2026-12-28: "against what champion I didn't perform", not only in lane, also as a duo; "best matchups"; "just show all". After trying it: "it has to be intelligent sorting … only show on top if 5 or more games and usually sort it down when it is only 1 matchup".
- **Scenarios:**
  - **S1** Given 0–1 against Zed, 0–3 against Sylas, 2–5 against Yasuo and 1–5 against Ahri, then the hardest are Ahri, Yasuo, Sylas, Zed: of the opponents the player loses to more often than not, first those met 5 times or more, then those met 2 to 4 times, then those met once; within each by the lowest win rate, and among equal ones the one with more games (A-43).
  - **S2** Given 1–0 against Lux, 4–0 against Viktor and 5–1 against Syndra, then the best are Syndra, Viktor, Lux: the hardest order the other way round.
  - **S3** Given 12 different opponents, then each list starts with 7 and `matchups.all` shows all 12, also those met only once.
  - **S4** Given "Any enemy", then a game counts once for each of the five enemies, with the role they played.
  - **S5** Given "Duo", then the pair is lane opponent and enemy jungler for top and mid, enemy jungler and enemy mid for the jungle, and both enemies of the bottom lane for bot and support (A-36).
  - **S6** Given a game in which Riot names no role for the needed enemy, then it is left out for "Lane opponent", "Enemy jungler" and "Duo", and still counts for "Any enemy".
  - **S7** Given games with other champions, then they do not count.
  - **S8** Given "Enemy jungler" was chosen, when the player opens another page and comes back, then it is still chosen.
  - **S9** Given an opponent met fewer than 5 times, then its row is paler than the others; the number of games stands out slightly in every row.
  - **S10** Given 3–3 against Jinx, 1–0 against Lux and 5–1 against Syndra, then in the hardest they follow after all opponents the player loses to, in this order.
- **Depends on:** STAT-007, STAT-009

### STAT-011 Most played champions, or the highest mastery
- **Status:** approved · **Priority:** MVP · **Since:** CR-0003
- **Requirement:** THE SYSTEM SHALL list on every profile the eight most played champions of the chosen queue, or those with the highest mastery, and all of them when the player asks for them, with games, win rate, KDA, gold difference at 15 minutes and mastery points.
- **Rationale:** J-01 and mockup. Boss, 2026-12-28: "I like to be able to expand it, so to see all in the end"; 2026-12-31: "I prefer in most played to have an option to see the highest mastery points … the most played or highest mastery is already filtered by that, I can see what they play soloq and what they play flex".
- **Scenarios:**
  - **S1** Given games on nine champions, then the eight with the most games are listed, the most played first.
  - **S3** Given games on nine champions, when "All 9" (`stat.mostPlayed.all`) is chosen, then all nine are listed in the same order, and "Fewer" (`stat.mostPlayed.fewer`) leads back to eight.
  - **S4** Given games on eight champions or fewer, then all are listed and there is nothing to expand.
  - **S5** Given 300,000 points on account A and 12,400 on account B, both ticked, then the champion shows "312k", whatever the filters of the page are; without account B it shows "300k", and a champion without points "–". A hint says that mastery counts all modes.
  - **S6** Given "Highest mastery" is chosen, then the champion with the most points is first; in the tab "All" also one without a counted game is there, with "–" for its numbers, and in a queue tab only champions played in this queue are listed.
  - **S7** Given the choice, then it stays while the app is open, for every profile.

### SET-018 Maths
- **Status:** approved · **Priority:** MVP · **Since:** CR-0046
- **Requirement:** THE SYSTEM SHALL explain on the page SCR-maths, called "Maths", how it works out the champion pool, counters, blind picks, bans, the pick advice, lanes, synergies and strengths, each with the question it answers, the formula in words, one worked example, and what the number does not know.
- **Rationale:** The boss, 2026-12-31: "I really like to have an overview how counters are calculated for example. It has to be well structured, not bloated, but still with detail"; and later: "rename this section to math or something similar".
- **Scenarios:**
  - **S1** Given a topic is chosen, then only this one is there; when the player comes back to the page, then it is still chosen.
  - **S2** Given the worked example of a topic, then every step shows its numbers, and the results are worked out by the same functions as everywhere else in the app.
  - **S3** Given a window of 1366 x 768, then the question, the formula and the example of each topic are seen without scrolling.
  - **S4** Given no account, no team and no internet, then the page is complete all the same.
  - **S5** Given the examples, then their champions are real and their players and numbers are marked as invented.
  - **S6** Given the topic "Lanes", then the example follows one lane from the stored games of two champions to the call on the map, and one line says what a clearly won lane is worth for the game.
  - **S7** Given the topic "Synergies", then the example follows one pair from its games to "together", and one line says how a pair against a pair is worked out.
  - **S8** Given "What it does not know" of the lanes, then it names what was tested and did not hold: champions that often win their lane do not win more matches (49 to 51%), and outscaling is a tendency without proof.

### SET-013 Tables
- **Status:** approved · **Priority:** MVP · **Since:** CR-0018
- **Requirement:** THE SYSTEM SHALL let every table be sorted by each of its columns, and keep a long table at a fixed height in which it scrolls under its headings.
- **Rationale:** The boss, 2026-12-29: "when expanding tables, they should scroll and not expand all the way … all tables should be sortable, like each column".
- **Scenarios:**
  - **S1** Given any table, when a heading is chosen, then the table is sorted by it; chosen again, the other way round. Before that it stands in the order that its page describes.
  - **S2** Given a value that is missing, then its row stands last in both directions.
  - **S3** Given a table with more than about 15 rows, then the table scrolls inside, its headings stay visible, and what stands below it on the page can still be reached.
  - **S4** Given "Show all" at a table, then the rest is reached by scrolling inside it.
  - **S5** Given only the keyboard, then every table can be sorted and scrolled, and the sorted column and its direction can be told without colour.
- **Not for:** the players on SCR-teams, who stand on cards (CR-0020); the table of a whole team there is sorted like any other. The table "Strengths and weaknesses" on SCR-strengths: its groups and their order are what makes it readable, and "Work on this first" above it already names the largest (A-323).

### NFR-PERF-001 Fast switching
- **Status:** approved · **Priority:** MVP · **Since:** CR-0002
- **Requirement:** THE SYSTEM SHALL show the new numbers within 200 ms after a change of accounts or filters, with 5,000 stored matches.
- **Rationale:** Constitution, quality bars.
- **Scenarios:**
  - **S1** Given 5,000 stored matches of three accounts, when an account is unticked on SCR-overview, then all numbers are updated within 200 ms on the boss's PC.
  - **S2** Given the same matches, when a role, a queue or the period is changed on SCR-strengths, then the page is updated within 200 ms.
  - **S3** Given the same matches, when the page of the most played champion is opened, then it is shown within 200 ms.

## REMOVED

- **STAT-012 Breakdown**, **STAT-013 Sort the breakdown**, **STAT-014 Few games stand apart**, **STAT-023 Statistics for one own champion** — the page they stood on is gone. The boss, 2026-12-31: "I dont really see many infos here … lot of infos are already on the profile".
- **SET-021 Show or hide the page Statistics** — it was there until the redesign.
