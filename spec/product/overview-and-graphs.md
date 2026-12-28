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
- **Requirement:** WHEN the player changes a filter, THE SYSTEM SHALL show all numbers of the page for exactly the games that match: by period and queue on SCR-overview, by period, queue and role on SCR-statistics and SCR-champion.
- **Rationale:** J-02, feature map: a page never applies a filter it does not show.
- **Scenarios:**
  - **S1** Given the app has just started, then the filters are "Season", "All queues" and "All roles".
  - **S2** Given 6 solo and 4 flex games, when "Solo" is chosen, then every number on the page is that of the 6 solo games.
  - **S3** Given "30 days" is chosen, then a game that started 29 days ago counts and one that started 31 days ago does not; "60 days" and "All games" work the same way.
  - **S4** Given "Solo" is chosen on SCR-overview, when the player opens SCR-statistics or SCR-champion, then "Solo" is still chosen there.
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
- **Status:** deprecated · **Priority:** MVP · **Since:** CR-0003
- **Removed:** CR-0004 — Boss, 2026-12-28: "The total graph is not really saying a lot, I prefer to only have graphs based per champ." The comparison with the last 20 games (STAT-004) stays.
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
- **Requirement:** THE SYSTEM SHALL list the seven most played champions on SCR-overview, and all played champions when the player asks for them, with games, win rate, KDA and gold difference at 15 minutes.
- **Rationale:** J-01 and mockup. Boss, 2026-12-28: "I like to be able to expand it, so to see all in the end".
- **Scenarios:**
  - **S1** Given games on nine champions, then the seven with the most games are listed, the most played first.
  - **S2** Given this list, when "Open statistics" (`stat.mostPlayed.open`) is chosen, then SCR-statistics opens, grouped by champion.
  - **S3** Given games on nine champions, when "Show all 9" (`stat.mostPlayed.all`) is chosen, then all nine are listed in the same order, and "Show fewer" (`stat.mostPlayed.fewer`) leads back to seven.
  - **S4** Given games on seven champions or fewer, then all are listed and there is nothing to expand.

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

### STAT-015 Open the page of a champion
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0004
- **Requirement:** WHEN the player activates one of their own champions in a table, THE SYSTEM SHALL open SCR-champion for it in place, with a way back to where the player came from.
- **Rationale:** Boss, 2026-12-28: graphs only per champion, when looking at its details.
- **Scenarios:**
  - **S1** Given SCR-overview, when a champion is activated under "Most played" or as own champion in the recent games, then its page opens.
  - **S2** Given SCR-statistics grouped by champion, when a champion is activated, then its page opens.
  - **S3** Given the page of a champion, then the sidebar still marks the page it was opened from and gets no entry of its own, and "Back" leads there as it was left.
  - **S4** Given only the keyboard, then every own champion in these tables can be reached and opened.

### STAT-016 Numbers of one champion
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0004
- **Requirement:** THE SYSTEM SHALL show on SCR-champion the key numbers of STAT-003 for the games with this champion that match the filters, each with the difference to the player's value over all champions with the same filters.
- **Rationale:** Boss, 2026-12-28 (mockup). "Am I better on it than usual?"
- **Scenarios:**
  - **S1** Given 28 wins in 43 games with Ahri and 95 wins in all 160 games, then "65.1%", "my average 59.4%" and "+5.7" are shown.
  - **S2** Given no game with this champion has a known gold difference, then it says so and no difference is shown.
  - **S3** Given no game with this champion matches the filters, then `champion.empty` says so and offers to show all games.
- **Depends on:** STAT-003, STAT-007

### STAT-017 Hardest and best matchups
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0004
- **Requirement:** THE SYSTEM SHALL list the opponents the player met with games, wins, losses, win rate and gold difference at 15 minutes, once with the hardest and once with the best first, for the kind of opponent the player chooses: lane opponent, enemy jungler, any enemy or duo.
- **Rationale:** Boss, 2026-12-28: "against what champion I didn't perform", not only in lane, also as a duo; "best matchups"; "just show all". After trying it: "it has to be intelligent sorting … only show on top if 5 or more games and usually sort it down when it is only 1 matchup".
- **Scenarios:**
  - **S1** Given 0–1 against Zed, 0–3 against Sylas, 2–5 against Yasuo and 1–5 against Ahri, then the hardest are Ahri, Yasuo, Sylas, Zed: of the opponents the player loses to more often than not, first those met 5 times or more, then those met 2 to 4 times, then those met once; within each by the lowest win rate, and among equal ones the one with more games (A-43).
  - **S2** Given 1–0 against Lux, 4–0 against Viktor and 5–1 against Syndra, then the best are Syndra, Viktor, Lux: the hardest order the other way round.
  - **S3** Given 12 different opponents, then each list starts with 7 and `matchups.all` shows all 12, also those met only once.
  - **S4** Given "Any enemy", then a game counts once for each of the five enemies, with the role they played.
  - **S5** Given "Duo", then the pair is lane opponent and enemy jungler for top and mid, enemy jungler and enemy mid for the jungle, and both enemies of the bottom lane for bot and support (A-36).
  - **S6** Given a game in which Riot names no role for the needed enemy, then it is left out for "Lane opponent", "Enemy jungler" and "Duo", and still counts for "Any enemy".
  - **S7** Given SCR-champion, then only games with this champion count; given SCR-statistics, then all games that match its filters.
  - **S8** Given "Enemy jungler" was chosen, when the player opens another page and comes back, then it is still chosen.
  - **S9** Given an opponent met fewer than 5 times, then its row is paler than the others; the number of games stands out slightly in every row.
  - **S10** Given 3–3 against Jinx, 1–0 against Lux and 5–1 against Syndra, then in the hardest they follow after all opponents the player loses to, in this order.
- **Depends on:** STAT-007, STAT-009

### STAT-018 After the lane
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0004
- **Requirement:** THE SYSTEM SHALL show on SCR-champion the win rate of the games in which the player was ahead, even or behind in gold against the lane opponent at 15 minutes, each with its likely range.
- **Rationale:** Boss, 2026-12-28 (mockup, graph 3): do I use a lead, do I come back? Even is up to 300 gold in both directions, about one kill (A-37).
- **Scenarios:**
  - **S1** Given games with +301, +300, −300 and −301, then one is ahead, two are even and one is behind.
  - **S2** Given 16 wins in 19 games ahead, then the win rate is 84% and the likely range 71% to 92% (A-39).
  - **S3** Given 40 games of which 30 have a known gold difference, then only these 30 count and the box says "from 30 of 40 games".
  - **S4** Given no game with a known gold difference, then `lane.unknown` says so in place of the table.
- **Depends on:** STAT-009

### STAT-019 Game length
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0004
- **Requirement:** THE SYSTEM SHALL show on SCR-champion the win rate of games under 25 minutes, from 25 to 30, from 30 to 35 and of 35 minutes and more, each with its likely range.
- **Rationale:** Boss, 2026-12-28 (mockup, graph 4): end early or wait? The limits are those of public statistics (A-38).
- **Scenarios:**
  - **S1** Given games of 24:59, 25:00, 29:59, 30:00 and 35:00, then the groups have 1, 2, 1 and 1 games.
  - **S2** Given no game in a group, then its row shows 0 games and "–" and has no mark in the graph.

### STAT-020 Solo, flex and roles
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0004
- **Requirement:** THE SYSTEM SHALL show on SCR-overview games, win rate, KDA and gold difference at 15 minutes for solo, for flex and for each role played.
- **Rationale:** Boss, 2026-12-28: tell solo and flex apart; takes the place of the total graph.
- **Scenarios:**
  - **S1** Given 6 solo and 4 flex games, then solo and flex stand first with 6 and 4 games, and the roles follow in the order top, jungle, mid, bot, support.
  - **S2** Given the filter "Solo", or a role that was never played, then a row without games is not shown.
- **Depends on:** STAT-007

### STAT-021 A picture leads into the page
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0004
- **Requirement:** THE SYSTEM SHALL show Riot's large picture of a champion behind the key numbers: on SCR-champion the champion of the page, on SCR-overview the most played one of the games shown.
- **Rationale:** Boss, 2026-12-28: a catch that leads the eye, "like a good photo".
- **Scenarios:**
  - **S1** Given most games with Ahri, when SCR-overview opens, then the picture of Ahri is shown; after a change to games with mostly Jinx it is that of Jinx.
  - **S2** Given a picture was shown once, when it is needed again, then it comes from this PC and not from the internet.
  - **S3** Given no internet and a picture that is not stored, then the key numbers stand on the plain ground and stay readable.
- **Depends on:** NFR-OFFL-001

### STAT-022 Games with this champion
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0004
- **Requirement:** THE SYSTEM SHALL list on SCR-champion the games of the page as STAT-005 does, without the column for the own champion.
- **Rationale:** Mockup, 2026-12-28.
- **Scenarios:**
  - **S1** Given 30 games with Ahri and 10 with others, when the page of Ahri opens, then the newest 20 games with Ahri are listed, and the other 10 after a click on `stat.showMore`.
- **Depends on:** STAT-005

### STAT-023 Statistics for one own champion
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0008
- **Requirement:** WHEN the player chooses one of their champions on SCR-statistics, THE SYSTEM SHALL count only the games on this champion for all numbers of the page.
- **Rationale:** Boss, 2026-12-28: the win rate per opponent, mapped to a specific champion. "All champions" stays, and is what the page starts with.
- **Scenarios:**
  - **S1** Given 4–1 against Zed with Ahri and 0–3 against Zed with Jinx, when "Ahri" is chosen and the table is grouped by opponent, then Zed shows 5 games and 80.0%; with "All champions" 8 games and 50.0%. The matchups follow in the same way.
  - **S2** Given games on three champions, then the choice offers "All champions" and these three with their number of games, the most played first; with another period, queue or role it offers those of the remaining games.
  - **S3** Given "Ahri" is chosen, when the player opens another page and comes back, then it is still chosen; the other pages do not count it.
  - **S4** Given "Ahri" is chosen, when a filter leaves no game on Ahri, then `stat.empty.filtered` says so, and `stat.empty.showAll` leads back to all games on all champions.
  - **S5** Given "Ahri" is chosen, when "Open statistics" is chosen on SCR-overview, then all champions are shown.
- **Depends on:** STAT-007, STAT-012, STAT-017

### STAT-024 Highest rank
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0016
- **Requirement:** THE SYSTEM SHALL show the highest solo queue rank of the chosen accounts at the top of SCR-overview.
- **Rationale:** The boss, 2026-12-28: "I like the highest rank to be displayed, it just looks good".
- **Scenarios:**
  - **S1** Given accounts in Gold II and Emerald IV, both chosen, then "Emerald IV" stands there with its points, the name of the account and a crest in the colour of the tier.
  - **S2** Given two accounts in the same tier and division, then the one with more points counts; from Master on only the points count within a tier.
  - **S3** Given no chosen account with a rank, then nothing is shown in its place.
