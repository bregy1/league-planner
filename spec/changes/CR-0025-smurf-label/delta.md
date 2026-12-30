# Delta CR-0025

## ADDED

### ACC-015 Smurf account
- **Status:** approved · **Priority:** MVP · **Since:** CR-0025
- **Requirement:** THE SYSTEM SHALL mark an account whose level is low for its solo rank as a smurf account, in the sidebar and beside the highest rank on SCR-overview.
- **Rationale:** The boss, 2026-12-30: "make a curve … to show a label 'smurf account'. On hover it says the reason, 'low level for this rank'".
- **Scenarios:**
  - **S1** Given level 99 at Platinum IV or higher, then the label is "smurf account" (`smurf.sure`).
  - **S2** Given level 200 at Diamond IV or 250 at Master, then the label is "smurf account?" (`smurf.likely`); with level 201 or 251 there is none.
  - **S3** Given the ranks between, then the limit rises by 50 levels with each tier and by 12.5 with each division: 50 at Gold IV, 100 at Platinum IV, 150 at Emerald IV, 200 at Diamond IV, and 250 from Master on. Below Gold there is no label.
  - **S4** Given the label, when the player points at it or reaches it by keyboard, then it says the level and the rank, and that the level is low for this rank.
  - **S5** Given an account without a solo rank or without a known level, then there is no label.
  - **S6** Given a new match of the account, then its level is taken from there. Matches stored before are enough to know it, and Riot is never asked for the level alone.

### SCOUT-036 Smurf account of a player
- **Status:** approved · **Priority:** MVP · **Since:** CR-0025
- **Requirement:** THE SYSTEM SHALL mark a player of a team whose known accounts all have a level too low for the player's highest solo rank, wherever the player heads a list on SCR-teams and SCR-facts.
- **Rationale:** The boss, 2026-12-30: "it should really be visible on the team overview as well".
- **Scenarios:**
  - **S1** Given a player with one account of level 80 at Diamond II, then the label stands at the name, and says in addition that the main account is not entered.
  - **S2** Given a second account of level 400 of the same player, with or without a rank, then the label is no longer at the name, and stands at the first account on SCR-teams only.
  - **S3** Given the label, then no number, estimate or advice is another one because of it.
  - **S4** Given a second account whose level is not known yet, then the label is not at the name, because that one may be the main account; it stands at the first account on SCR-teams only.

## MODIFIED

None.
