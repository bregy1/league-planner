# Delta — CR-0014

## IN SCOPE

DRAFT-001 to DRAFT-008

## MODIFIED

### SCOUT-016 Details of an enemy champion
- **Status:** approved · **Priority:** MVP · **Since:** CR-0011
- **Requirement:** WHEN the player chooses a champion of an enemy, THE SYSTEM SHALL show the parts of its ban value, the answers of our player in this role with their parts, and the record of the enemy on it.
- **Rationale:** The boss, 2026-12-28: "also possible counters".
- **Scenarios:**
  - **S1** Given Gnar with an estimate of 54.1 and a matchup of +1.2, then the total is 55.3, and it stands first as "best"; answers less than 2 points behind say "tie".
  - **S2** Given an answer with fewer than 10 games, then it stands after the others and says "few games".
  - **S3** Given the record, then games, win rate, games in the last 14 days, last played and mastery are shown, and the accounts of the player with their ranks.
  - **S4** Given the question how to counter a champion before one was chosen, then it is about the most valuable ban.

### SCOUT-019 They picked …
- **Status:** approved · **Priority:** MVP · **Since:** CR-0011
- **Requirement:** WHEN the player types the beginning of a champion's name into "They picked" on SCR-comparison, THE SYSTEM SHALL choose that champion on the board.
- **Rationale:** In the draft there are seconds, not minutes.
- **Scenarios:**
  - **S1** Given "lee" and Enter, then Lee Sin of the enemy is chosen and its answers are shown.
  - **S2** Given a champion that neither team shows, then the page says "not on the board".
  - **S3** Given a champion that several players on the board play, then the list names all of them, and Enter chooses the enemy who plays it most.
