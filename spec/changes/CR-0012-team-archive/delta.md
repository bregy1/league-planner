# Delta — CR-0012

## MODIFIED

### SCOUT-004 Change a team
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** THE SYSTEM SHALL let the player change every entry of a team at any time, and keep the games of the players that stay.
- **Rationale:** Line-ups change until the last evening.
- **Scenarios:**
  - **S1** Given a loaded team, when a player gets another role, then the comparison uses it at once and nothing is loaded again.
  - **S2** Given a loaded team, when a substitute is added, then only the games of the new player are loaded.
  - **S3** Given two players with the same role, then the one entered first is in the first line-up, and the other is the substitute.
  - **S4** Given a new match day more than 14 days ago, such as a mistyped year, then the team is not saved and the field says why, because it would go to the archive at once; an archived team can be changed without a new match day.

### SCOUT-009 Archive of past enemy teams (was: "Delete an enemy team")
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** THE SYSTEM SHALL keep an enemy team with everything loaded for it until the player deletes it, and show it in an archive once its match day is more than 14 days ago.
- **Rationale:** The same opponent may come again, and the list shows only what matters now (boss, 2026-12-28).
- **Scenarios:**
  - **S1** Given a match day 15 days ago, when the app is open or starts, then the team is in the archive and no longer in the list, and its accounts, ranks, mastery and games are still stored.
  - **S3** Given a match that an own account or a player of another team played as well, when a team is deleted, then the match stays, and nothing changes in the own numbers.
  - **S4** Given the player deletes a team, archived or not, then the app asks once and says what will be gone.
  - **S6** Given archived teams, then a button says how many there are and shows or hides them, the latest match first; without any, there is no button.
  - **S7** Given an archived team, when it is chosen, then its players, the comparison, "Change", "Renew" and "Delete" work as for any other team.
  - **S8** Given an archived team, when it gets a new match day, then it is back in the list with its games, and only new ones are loaded.

### SCOUT-012 Both teams side by side
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** THE SYSTEM SHALL show on SCR-comparison for each role both players with rank and number of games, and their champions in the role by share, each with games and win rate.
- **Rationale:** The boss, 2026-12-28: "see what champs they play totally", "really compare the two teams".
- **Scenarios:**
  - **S1** Given 104 of 135 games in the role on Fiora, 63 won, then the row says 77%, 104 games and 61%.
  - **S2** Given more than six champions of a player, then the six most played are shown, and a button shows all.
  - **S3** Given two players of a role, then their ranks and games stand side by side, without a verdict who is better, and the page says that win rates are against players of their own rank.
  - **S4** Given a champion both teams play, one with fewer than 10 games, or one with 8 or more games in the last 14 days that are at least 60% of all, then it is marked as such.
  - **S5** Given an enemy with 5 games or more in another role, then the most played champion there is named with that role.
  - **S6** Given several enemy teams in the list, then the one with the next match day is chosen, and another one can be.
  - **S7** Given a role without a player or a player without a game in it, then the column says so.
  - **S8** Given only archived teams, then the page asks for the next opponent; an archived team that was chosen on SCR-teams is compared like any other.

### ACC-013 Own matches are kept for good
- as in CR-0011, with one scenario changed:
  - **S3** Given a match that only players of a deleted team played, then it is deleted with the team; archiving a team deletes nothing (SCOUT-009).
