# Delta of CR-0041

## ADDED

### STAT-028 Level
- **Status:** draft · **Priority:** MVP · **Since:** CR-0041
- **Requirement:** THE SYSTEM SHALL show the level of a player beside the name on every profile, and the level of each account in its box.
- **Rationale:** The boss, 2026-12-31: "for any player profile, player level is missing!"
- **Scenarios:**
  - **S1** Given several chosen accounts, then the level at the name is the one of the main account, else the highest.
  - **S2** Given an account without a stored game, then its level is "–".
- **Depends on:** ACC-015

### STAT-029 Games played
- **Status:** draft · **Priority:** MVP · **Since:** CR-0041
- **Requirement:** THE SYSTEM SHALL show on every profile how many games were won and lost in each week or month of the chosen period, for all queues or a chosen one.
- **Rationale:** The boss, 2026-12-31: "I like the League of Graphs overview of 'how many games played' with selectable queues like soloq or flex."
- **Scenarios:**
  - **S1** Given games in several weeks, then each week has its won games above a line and its lost ones below, on the same scale; a week without a game keeps its place.
  - **S2** Given a week is pointed at or chosen with the arrow keys, then its dates, games, won and lost, win rate and hours stand there.
  - **S3** Given "Solo" or "Flex" in the box, then only this box follows; when the filter of the page changes, the box follows it.
  - **S4** Given the chosen games, then beside the chart stand their number, win rate, hours, games per day, and the longest streaks of won and lost games.
  - **S5** Given "Table", then the same numbers stand in a table.
  - **S6** Given no game in the period, then the box says so.
- **Depends on:** STAT-002

### STAT-030 Peak and past ranks
- **Status:** draft · **Priority:** MVP · **Since:** CR-0041
- **Requirement:** THE SYSTEM SHALL show on every profile the highest rank of this season and the rank at the end of earlier seasons.
- **Rationale:** The boss, 2026-12-31: "'highest rank this season' and also ranks of preseason, like League of Graphs".
- **Scenarios:**
  - **S1** Given several chosen accounts, then the best one of each season is shown, with its name.
  - **S2** Given [NEEDS DECISION: may the app ask OP.GG for the past ranks of (a) every shown player (recommended), (b) only our own team, (c) nobody? It sends their Riot IDs there], then the seasons follow with peak and end, the newest four first and the others with one click.
  - **S3** Given the source does not answer, then the ranks fetched before stay with their age, and the page offers to try again.
  - **S4** Given no source was asked yet, then the peak is the highest rank the app has seen itself, with the day since when.
  - **S5** Given a season without a rank, then it is not in the list.
- **Depends on:** STAT-024, CNTR-012

## MODIFIED

None.

## REMOVED

None.
