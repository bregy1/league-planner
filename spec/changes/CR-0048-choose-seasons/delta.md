# Delta of CR-0048

## ADDED

### STAT-032 Choose seasons
- **Status:** approved · **Priority:** MVP · **Since:** CR-0048
- **Requirement:** THE SYSTEM SHALL let the player choose as the period one or several of the seasons with stored games.
- **Rationale:** The boss, 2026-12-28: one season or several together, like the accounts.
- **Scenarios:**
  - **S1** Given stored games of 2026 and 2024, then these two seasons are offered, each with its number of games, and 2025 is not.
  - **S2** Given two seasons are ticked, then the page counts the games of both, and the filter says which ones.
  - **S3** Given one season is left ticked, when it is unticked, then the current season is chosen.
  - **S4** Given 30 days, 60 days or everything is chosen, then no season is ticked; ticking one replaces it.
  - **S5** Given "Season" was the choice, when a new season starts, then it means the new one. Given seasons were ticked by hand, then they stay.
  - **S6** Given the current season has fewer than 20 games of the ticked accounts and the one before has more, then the page offers with one click to take both.
  - **S7** Given a profile of somebody else, then the seasons offered are those with stored games of this player.

## MODIFIED

None.

## REMOVED

None.
