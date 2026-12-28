# Delta — CR-0014

## IN SCOPE

DRAFT-001 to DRAFT-008

## MODIFIED

### SCOUT-012 Both teams side by side
- **Status:** approved · **Priority:** MVP · **Since:** CR-0011
- **Requirement:** THE SYSTEM SHALL show on SCR-comparison for each role both players with rank and number of games, and their champions in the role by share, each with games and win rate.
- **Rationale:** The boss, 2026-12-28: "see what champs they play totally", "really compare the two teams".
- **Scenarios:**
  - **S1** Given 104 of 135 games in the role on Fiora, 63 won, then the row says 77%, 104 games and 61%.
  - **S2** Given more than six champions of a player, then the six most played are shown, and a button shows all.
  - **S3** Given two players of a role, then their ranks and games stand side by side, without a verdict who is better, and the page says that win rates are against players of their own rank.
  - **S4** Given a champion both teams play, one with fewer than 10 games, or a new one, then it is marked as such. New: 8 games or more in the last 14 days, at least 60% of all on it, and at least twice the share of the role it had in the games before; without any older game of the player nothing is new.
  - **S5** Given an enemy with 5 games or more in another role, then the most played champion there is named with that role.
  - **S6** Given several enemy teams in the list, then the one with the next match day is chosen, and another one can be.
  - **S7** Given a role without a player or a player without a game in it, then the column says so.
  - **S8** Given only archived teams, then the page asks for the next opponent; an archived team that was chosen on SCR-teams is compared like any other.

### SCOUT-016 Details of an enemy champion
- **Status:** approved · **Priority:** MVP · **Since:** CR-0011
- **Requirement:** WHEN the player chooses a champion of an enemy, THE SYSTEM SHALL show the parts of its ban value, the answers of our player in this role with their parts, and the record of the enemy on it.
- **Rationale:** The boss, 2026-12-28: "also possible counters".
- **Scenarios:**
  - **S1** Given Gnar with an estimate of 54.1 and a matchup of +1.2, then the total is 55.3, and it stands first as "best"; answers less than 2 points behind say "tie".
  - **S2** Given an answer with fewer than 10 games, then it stands after the others and says "few games".
  - **S3** Given the record, then games, win rate, games in the last 14 days, last played and mastery are shown, and the accounts of the player with their ranks.
  - **S4** Given the question how to counter a champion before one was chosen, or asked again after the chosen one is gone, then it is about the most valuable ban.

### SCOUT-019 They picked …
- **Status:** approved · **Priority:** MVP · **Since:** CR-0011
- **Requirement:** WHEN the player types the beginning of a champion's name into "They picked" on SCR-comparison, THE SYSTEM SHALL choose that champion on the board.
- **Rationale:** In the draft there are seconds, not minutes.
- **Scenarios:**
  - **S1** Given "lee" and Enter, then Lee Sin of the enemy is chosen and its answers are shown.
  - **S2** Given a champion that neither team shows, then the page says "not on the board".
  - **S3** Given a champion that several players on the board play, then the list names all of them, and Enter chooses the enemy who plays it most.
