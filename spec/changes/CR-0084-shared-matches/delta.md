# Delta of CR-0084

## MODIFIED

### SET-028 Say quietly what is being fetched
- **Status:** approved · **Priority:** MVP · **Since:** CR-0070
- **Requirement:** WHILE the app fetches something, THE SYSTEM SHALL show in the status bar one small sign with what it is.
- **Rationale:** The boss, 2027-01-01: "a very subtle info".
- **Scenarios:**
  - **S1** Given matches of the own accounts are being loaded, then the sign stands beside the progress and the remaining time.
  - **S2** Given no own update, and players of a team are being loaded, then it names the team, and the progress on hover.
  - **S3** Given only public numbers are being loaded, then it says so without naming each source; the sources stand there on hover.
  - **S4** Given several things at once, then one is named, own accounts first, then teams, then the exchange with the others, then public numbers.
  - **S5** Given it begins or ends, then the buttons at the right end stay where they are, nothing blinks, and a screen reader is not interrupted.
  - **S6** Given the system asks for less motion, then the sign does not move.
  - **S7** Given the exchange with the others, then it says so, and on hover how many matches are given or taken.

## IN SCOPE

TEAM-004, TEAM-009, TEAM-011 (S3 comes with TEAM-008), TEAM-014, TEAM-001.S1, TEAM-003.S1, TEAM-003.S3, TEAM-013.S4.
