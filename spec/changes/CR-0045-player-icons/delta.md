# Delta of CR-0045

## ADDED

### STAT-031 Icon of a player
- **Status:** approved · **Priority:** later · **Since:** CR-0045
- **Requirement:** THE SYSTEM SHALL show the icon that a player's main account has in the League client at the head of their profile and on their card on SCR-teams and SCR-facts.
- **Rationale:** The boss, 2026-12-29: "Icons of the players of the own team"; "the players should be more differentiated".
- **Scenarios:**
  - **S1** Given a player with a main account, then the icon is the one of its newest stored match; without a main account it is the one of the account with the highest level.
  - **S2** Given no stored match, or an icon that Data Dragon does not have, then the first letter of the name stands in its place, in the same size.
  - **S3** Given an icon was shown once, then it is shown without internet as well, and is not fetched again.
  - **S4** Given matches that were stored before this version, then their players have icons without anything being loaded from Riot.
  - **S5** Given a screen reader, then the icon says nothing, because the name stands beside it.
- **Depends on:** ACC-015, NFR-OFFL-001

## MODIFIED

None.

## REMOVED

None.
