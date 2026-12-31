# Delta of CR-0044

## ADDED

### STAT-030 Peak and past ranks
- **Status:** draft · **Priority:** MVP · **Since:** CR-0044
- **Requirement:** THE SYSTEM SHALL show on every profile the highest rank of this season and the rank at the end of earlier seasons.
- **Rationale:** The boss, 2026-12-31: "'highest rank this season' and also ranks of preseason, like League of Graphs".
- **Scenarios:**
  - **S1** Given several chosen accounts, then the best one of each season is shown, with its name.
  - **S2** Given [NEEDS DECISION: may the app ask OP.GG for the past ranks of (a) every shown player (recommended), (b) only our own team, (c) nobody? It sends their Riot IDs there], then the seasons follow with peak and end, the newest four first and the others with one click.
  - **S3** Given the source does not answer, then the ranks fetched before stay with their age, and the page offers to try again.
  - **S4** Given no source was asked yet, then the peak is the highest rank the app has seen itself, with the day since when.
  - **S5** Given a season without a rank, then it is not in the list.
- **Depends on:** STAT-024, STAT-033, CNTR-012

## MODIFIED

None.

## REMOVED

None.
