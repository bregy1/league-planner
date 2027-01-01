# Delta of CR-0098

## MODIFIED

### STAT-005 Recent games
- **Status:** approved · **Priority:** MVP · **Since:** CR-0002
- **Requirement:** THE SYSTEM SHALL list the games of the page on SCR-overview and SCR-profile, newest first, with result, champion, opponent, role, kills, deaths, assists, KDA, CS per minute, gold difference at 15 minutes, LP gained, queue, account and time.
- **Rationale:** Feature map and mockup. The boss, 2027-01-02: LP gained in place of vision per minute. The ground of the rows: the boss, the same day.
- **Scenarios:**
  - **S1** Given 400 games, when SCR-overview opens, then the newest 20 are listed, and 20 more with each click on `stat.showMore`.
  - **S2** Given a game in which Riot names no role, then role, opponent and gold difference show "–" and the game still counts.
  - **S3** Given a game that ended today, then its time is "today", judged by the clock of this PC.
  - **S4** Given a game that was won and one that was lost, then the whole row of the first has a green ground and that of the second a red one, and the letter says the same.
  - **S5** Given a game that does not count, a normal, ARAM or Arena one, then its row has no such ground.
