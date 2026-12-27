# Overview and graphs (`STAT`)

One set of numbers over all of the player's accounts, from their own games.

- **Journeys:** J-01, J-02 · **Screens:** SCR-overview, SCR-statistics · **NFRs:** NFR-PERF-001, NFR-OFFL-001

## Requirements

### STAT-001 One win rate over all accounts
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0002
- **Requirement:** THE SYSTEM SHALL calculate every number of a page from the counted games of all ticked accounts together that match the filters of this page.
- **Rationale:** The north star in `vision.md`. An average of the accounts' win rates would be wrong.
- **Scenarios:**
  - **S1** Given account A with 5 wins in 10 games and account B with 21 wins in 30 games, when both are ticked, then the win rate is 65.0% (26 of 40), not 60.0%.
  - **S2** Given a match in which two ticked accounts took part, then it counts as one game for each of them.
  - **S3** Given 420 counted games that match the filters, when SCR-overview or SCR-statistics is open, then it says how many accounts and games the numbers come from and since when.
- **Depends on:** ACC-004, STAT-002, STAT-007

### STAT-002 Which games count
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0002
- **Requirement:** THE SYSTEM SHALL count only finished ranked games, solo and flex.
- **Rationale:** Boss, 2026-12-27: "Ranked only."
- **Scenarios:**
  - **S1** Given 6 solo, 4 flex and 5 ARAM games, then the overview counts 10 games.
  - **S2** Given a game that ended early as a remake, then it is neither a win nor a loss and is not counted.
  - **S3** Given a normal, Swiftplay or Clash game, then it is not counted.

### STAT-003 Key numbers
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0002
- **Requirement:** THE SYSTEM SHALL show record, win rate, KDA, CS per minute, gold difference at 15 minutes and vision per minute.
- **Rationale:** Feature map and mockup.
- **Scenarios:**
  - **S1** Given two games with 6/1/7 and 0/5/3, then KDA is 2.67 ((6+0+7+3) ÷ (1+5)), calculated from the sums and not as an average of the two games.
  - **S2** Given games without any death, then KDA is calculated as if there had been one.
  - **S3** Given one game with 200 CS in 25 minutes and one with 100 CS in 20 minutes, then CS per minute is 6.7 (300 ÷ 45).
  - **S4** Given any of these numbers, when the player points at it or reaches it by keyboard, then its meaning is explained.
- **Depends on:** STAT-009

### STAT-004 Compare with the last 20 games
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0002
- **Requirement:** THE SYSTEM SHALL show for each key number except the record its value over the last 20 counted games and the difference to the value over all.
- **Rationale:** Shows at a glance whether things are getting better.
- **Scenarios:**
  - **S1** Given a win rate of 48.6% over all games and 11 wins in the last 20, then "55.0%" and "+6.4" are shown.
  - **S2** Given two ticked accounts, then the last 20 are the newest 20 of both together.
  - **S3** Given fewer than 40 counted games, then `stat.tooFewGames` is shown instead of the difference, because the last 20 would mostly be compared with themselves.

### STAT-005 Recent games
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0002
- **Requirement:** THE SYSTEM SHALL list the games of the page on SCR-overview, newest first, with result, champion, opponent, role, kills, deaths, assists, KDA, CS per minute, gold difference at 15 minutes, vision per minute, queue, account and time.
- **Rationale:** Feature map and mockup.
- **Scenarios:**
  - **S1** Given 400 games, when SCR-overview opens, then the newest 20 are listed, and 20 more with each click on `stat.showMore`.
  - **S2** Given a game in which Riot names no role, then role, opponent and gold difference show "–" and the game still counts.
  - **S3** Given a game that ended today, then its time is "today", judged by the clock of this PC.

### STAT-006 Nothing to show
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0002
- **Requirement:** IF the ticked accounts have no counted game, THEN THE SYSTEM SHALL show the reason and the next step instead of numbers.
- **Rationale:** Zeros would look like a result. J-01 and J-02, what can go wrong.
- **Scenarios:**
  - **S1** Given no account, then `stat.empty.noAccount` offers to add one.
  - **S2** Given accounts but none ticked, then `stat.empty.noneTicked` offers to tick all.
  - **S3** Given an account whose first matches are still loading, then `stat.empty.loading` shows the progress.
  - **S4** Given an account for which Riot knows no ranked games, then `stat.empty.noGames` says so and suggests checking the region.

### STAT-007 Filter by period, queue and role
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0003
- **Requirement:** WHEN the player changes a filter, THE SYSTEM SHALL show all numbers of the page for exactly the games that match: by period and queue on SCR-overview, by period, queue and role on SCR-statistics.
- **Rationale:** J-02, feature map: a page never applies a filter it does not show.
- **Scenarios:**
  - **S1** Given the app has just started, then the filters are "Season", "All queues" and "All roles".
  - **S2** Given 6 solo and 4 flex games, when "Solo" is chosen, then every number on the page is that of the 6 solo games.
  - **S3** Given "30 days" is chosen, then a game that started 29 days ago counts and one that started 31 days ago does not; "60 days" and "All games" work the same way.
  - **S4** Given "Solo" is chosen on SCR-overview, when the player opens SCR-statistics, then "Solo" is still chosen there.
  - **S5** Given "Mid" is chosen on SCR-statistics, when the player opens SCR-overview, then it counts all roles; back on SCR-statistics "Mid" is still chosen.
  - **S6** Given ticked accounts with games, none of which matches the filters, then `stat.empty.filtered` says so and offers to show all games.
- **Depends on:** STAT-001

### STAT-008 What the current season is
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0003
- **Requirement:** THE SYSTEM SHALL count a game to the current season when it was played on a patch with the same main number as the current patch.
- **Rationale:** Riot starts every season with a new main number (A-28), so no list of dates has to be kept up to date.
- **Scenarios:**
  - **S1** Given the current patch 16.24 and games on 16.24, 16.1 and 15.24, then "Season" counts the first two.
  - **S2** Given patch 17.1 is out and no game was played on it, then "Season" shows `stat.empty.filtered`, and all earlier games are still there under "All games".
  - **S3** Given the current patch is not known yet, or the newest stored game was played on a newer one, then the patch of that game is used.

### STAT-009 Gold difference at 15 minutes
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0003
- **Requirement:** THE SYSTEM SHALL calculate the gold difference at 15 minutes as the player's gold minus the gold of the lane opponent, averaged over the games for which it is known.
- **Rationale:** Feature map. It shows the lane without the rest of the game.
- **Scenarios:**
  - **S1** Given 5,480 gold for the player and 5,130 for the lane opponent at 15 minutes, then the game shows "+350".
  - **S2** Given three games with +300, −100 and an unknown value, then the average is +100 and the page says that it comes from 2 of 3 games.
  - **S3** Given no game with a known value, then "–" is shown, never 0.
  - **S4** Given STAT-004, then the last 20 games and the at least 40 games are counted among those with a known value.
- **Depends on:** ACC-014

### STAT-010 Trend
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0003
- **Requirement:** THE SYSTEM SHALL draw a line in which every point is the value over 20 games, that game and the 19 before it: the win rate on SCR-overview, a key number of the player's choice on SCR-statistics.
- **Rationale:** Feature map. A line through single games would only show noise.
- **Scenarios:**
  - **S1** Given 60 games, then the line has 41 points, and its last value is the one shown as "last 20" (STAT-004).
  - **S2** Given SCR-statistics, then win rate, KDA, CS per minute, gold difference and vision per minute can be chosen, and the choice stays when the player changes the page.
  - **S3** Given a trend, then a dashed line shows the value over all games of the page, with its number.
  - **S4** Given a trend, when the player points at it or moves along it with the arrow keys, then the value and the date of the game at this point are shown.
  - **S5** Given fewer than 21 games with a value, then `stat.trend.tooFewGames` says how many there are and how many it takes.

### STAT-011 Most played champions
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0003
- **Requirement:** THE SYSTEM SHALL list the seven most played champions on SCR-overview with games, win rate, KDA and gold difference at 15 minutes.
- **Rationale:** J-01 and mockup.
- **Scenarios:**
  - **S1** Given games on nine champions, then the seven with the most games are listed, the most played first.
  - **S2** Given this list, when "All champions" (`stat.mostPlayed.all`) is chosen, then SCR-statistics opens, grouped by champion.

### STAT-012 Breakdown
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0003
- **Requirement:** THE SYSTEM SHALL show on SCR-statistics one table with the games grouped by champion, role, lane opponent, account or queue, as the player chooses, with games, wins, losses, win rate, KDA, CS per minute, gold difference at 15 minutes, vision per minute and the last 10 results of each group.
- **Rationale:** Feature map: one table instead of many small panels.
- **Scenarios:**
  - **S1** Given two games on one champion with 6/1/7 and 0/5/3, one of them won, then its row shows 2 games, 1 win, 1 loss, 50.0% and KDA 2.67, calculated from the sums as in STAT-003.
  - **S2** Given any grouping, then the games of all rows together are the games named at the top of the page.
  - **S3** Given games in which Riot names no role, then they form a row of their own when grouped by role or lane opponent.
  - **S4** Given "Opponent" is chosen, when the player opens another page and comes back, then it is still chosen.

### STAT-013 Sort the breakdown
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0003
- **Requirement:** WHEN the player activates a column header of the breakdown, THE SYSTEM SHALL sort the table by this column, and in the other direction when it is activated again.
- **Rationale:** `design/direction.md`, rule 1.
- **Scenarios:**
  - **S1** Given the breakdown is opened for the first time, then the group with the most games is first.
  - **S2** Given a click on "Win rate", then the highest is first; after a second click the lowest is. Names start with A.
  - **S3** Given groups without a known gold difference, when the table is sorted by it, then they are last in both directions.
  - **S4** Given only the keyboard, then every column can be sorted, and the sorted column and its direction can be told without colour.

### STAT-014 Few games stand apart
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0003
- **Requirement:** THE SYSTEM SHALL list groups with fewer than 10 games below all others, under a heading that says so.
- **Rationale:** Otherwise a champion played once and won would lead every sorting (A-33).
- **Scenarios:**
  - **S1** Given one champion with 30–20 and one with 2–0, when the table is sorted by win rate, then the first is on top and the second is under "Fewer than 10 games".
  - **S2** Given only groups with 10 games or more, then this heading is not shown.
