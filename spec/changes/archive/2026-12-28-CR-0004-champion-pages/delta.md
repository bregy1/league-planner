# Delta — CR-0004

## ADDED

### STAT-015 Open the page of a champion
- **Status:** approved · **Priority:** MVP · **Since:** CR-0004
- **Requirement:** WHEN the player activates one of their own champions in a table, THE SYSTEM SHALL open SCR-champion for it.
- **Rationale:** Boss, 2026-12-28: graphs only per champion, when looking at its details.
- **Scenarios:**
  - **S1** Given SCR-overview, when a champion is activated under "Most played" or as own champion in the recent games, then its page opens.
  - **S2** Given SCR-statistics grouped by champion, when a champion is activated, then its page opens.
  - **S3** Given the page of a champion was opened, then the sidebar shows this champion below "Statistics" until another one is opened, and leads back to it.
  - **S4** Given only the keyboard, then every own champion in these tables can be reached and opened.

### STAT-016 Numbers of one champion
- **Status:** approved · **Priority:** MVP · **Since:** CR-0004
- **Requirement:** THE SYSTEM SHALL show on SCR-champion the key numbers of STAT-003 for the games with this champion that match the filters, each with the difference to the player's value over all champions with the same filters.
- **Rationale:** Boss, 2026-12-28 (mockup). "Am I better on it than usual?"
- **Scenarios:**
  - **S1** Given 28 wins in 43 games with Ahri and 95 wins in all 160 games, then "65.1%", "my average 59.4%" and "+5.7" are shown.
  - **S2** Given no game with this champion has a known gold difference, then it says so and no difference is shown.
  - **S3** Given no game with this champion matches the filters, then `champion.empty` says so and offers to show all games.
- **Depends on:** STAT-003, STAT-007

### STAT-017 Hardest and best matchups
- **Status:** approved · **Priority:** MVP · **Since:** CR-0004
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
- **Status:** approved · **Priority:** MVP · **Since:** CR-0004
- **Requirement:** THE SYSTEM SHALL show on SCR-champion the win rate of the games in which the player was ahead, even or behind in gold against the lane opponent at 15 minutes, each with its likely range.
- **Rationale:** Boss, 2026-12-28 (mockup, graph 3): do I use a lead, do I come back? Even is up to 300 gold in both directions, about one kill (A-37).
- **Scenarios:**
  - **S1** Given games with +301, +300, −300 and −301, then one is ahead, two are even and one is behind.
  - **S2** Given 16 wins in 19 games ahead, then the win rate is 84% and the likely range 71% to 92% (A-39).
  - **S3** Given 40 games of which 30 have a known gold difference, then only these 30 count and the box says "from 30 of 40 games".
  - **S4** Given no game with a known gold difference, then `lane.unknown` says so in place of the table.
- **Depends on:** STAT-009

### STAT-019 Game length
- **Status:** approved · **Priority:** MVP · **Since:** CR-0004
- **Requirement:** THE SYSTEM SHALL show on SCR-champion the win rate of games under 25 minutes, from 25 to 30, from 30 to 35 and of 35 minutes and more, each with its likely range.
- **Rationale:** Boss, 2026-12-28 (mockup, graph 4): end early or wait? The limits are those of public statistics (A-38).
- **Scenarios:**
  - **S1** Given games of 24:59, 25:00, 29:59, 30:00 and 35:00, then the groups have 1, 2, 1 and 1 games.
  - **S2** Given no game in a group, then its row shows 0 games and "–" and has no mark in the graph.

### STAT-020 Solo, flex and roles
- **Status:** approved · **Priority:** MVP · **Since:** CR-0004
- **Requirement:** THE SYSTEM SHALL show on SCR-overview games, win rate, KDA and gold difference at 15 minutes for solo, for flex and for each role played.
- **Rationale:** Boss, 2026-12-28: tell solo and flex apart; takes the place of the total graph.
- **Scenarios:**
  - **S1** Given 6 solo and 4 flex games, then solo and flex stand first with 6 and 4 games, and the roles follow in the order top, jungle, mid, bot, support.
  - **S2** Given the filter "Solo", or a role that was never played, then a row without games is not shown.
- **Depends on:** STAT-007

### STAT-021 A picture leads into the page
- **Status:** approved · **Priority:** MVP · **Since:** CR-0004
- **Requirement:** THE SYSTEM SHALL show Riot's large picture of a champion behind the key numbers: on SCR-champion the champion of the page, on SCR-overview the most played one of the games shown.
- **Rationale:** Boss, 2026-12-28: a catch that leads the eye, "like a good photo".
- **Scenarios:**
  - **S1** Given most games with Ahri, when SCR-overview opens, then the picture of Ahri is shown; after a change to games with mostly Jinx it is that of Jinx.
  - **S2** Given a picture was shown once, when it is needed again, then it comes from this PC and not from the internet.
  - **S3** Given no internet and a picture that is not stored, then the key numbers stand on the plain ground and stay readable.
- **Depends on:** NFR-OFFL-001

### STAT-022 Games with this champion
- **Status:** approved · **Priority:** MVP · **Since:** CR-0004
- **Requirement:** THE SYSTEM SHALL list on SCR-champion the games of the page as STAT-005 does, without the column for the own champion.
- **Rationale:** Mockup, 2026-12-28.
- **Scenarios:**
  - **S1** Given 30 games with Ahri and 10 with others, when the page of Ahri opens, then the newest 20 games with Ahri are listed, and the other 10 after a click on `stat.showMore`.
- **Depends on:** STAT-005

## MODIFIED

### STAT-007 Filter by period, queue and role
- **Status:** approved · **Priority:** MVP · **Since:** CR-0003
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

### NFR-PERF-001 Fast switching
- **Status:** approved · **Priority:** MVP · **Since:** CR-0002
- **Requirement:** THE SYSTEM SHALL show the new numbers within 200 ms after a change of accounts or filters, with 5,000 stored matches.
- **Rationale:** Constitution, quality bars.
- **Scenarios:**
  - **S1** Given 5,000 stored matches of three accounts, when an account is unticked on SCR-overview, then all numbers are updated within 200 ms on the boss's PC.
  - **S2** Given the same matches, when a filter, the grouping or the kind of opponent is changed on SCR-statistics, then the page is updated within 200 ms.
  - **S3** Given the same matches, when the page of the most played champion is opened, then it is shown within 200 ms.

## REMOVED

### STAT-010 Trend
- **Reason:** Boss, 2026-12-28: "The total graph is not really saying a lot, I prefer to only have graphs based per champ." The comparison with the last 20 games (STAT-004) stays.
