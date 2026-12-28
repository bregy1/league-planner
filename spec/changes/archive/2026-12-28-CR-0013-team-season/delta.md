# Delta — CR-0013

## MODIFIED

**Games of a player** (definition at the top of the area file): all loaded counted games of the current season over all accounts of the player; while these are fewer than 100, those of the last season as well.

## ADDED

### SCOUT-022 Load the whole season
- **Status:** approved · **Priority:** MVP · **Since:** CR-0013
- **Requirement:** WHEN the player asks for all games of a team, THE SYSTEM SHALL load every ranked game of the season of its players.
- **Rationale:** The newest 100 games are there quickly and are a start; the whole season shows what somebody really plays.
- **Depends on:** SCOUT-006, SCOUT-007
- **Scenarios:**
  - **S1** Given a team with its newest 100 games loaded, when the player clicks "Load all", then the rest of the season follows for every player, the newest first, a stored match is not asked for again, a row says for example "140 of 812 games", and the button says "Whole season" from then on.
  - **S2** Given several teams, then every player of all of them gets the newest 100 games before the rest of a season goes on.
  - **S3** Given a player with fewer than 100 games this season over all accounts, then the games of the last season are loaded and counted as well; with 100 or more, only this season counts.
  - **S4** Given a team with its whole season loaded, then new games are added every day and nothing is missing in between, also with more than 100 new games; a player added to it later gets the whole season too.
  - **S5** Given a team whose match day has passed, when the player clicks "Load all", then its season is loaded as well; one asked for before is loaded to the end, also when the match day passes meanwhile.
  - **S6** Given own accounts in the sidebar, then all their games of the season count without a click, because the own update loads them.
