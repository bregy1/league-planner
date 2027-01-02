# Delta of CR-0118

## IN SCOPE

LOOK-001 to LOOK-006 (`spec/product/guest-accounts.md`).

## MODIFIED

### SCOUT-010 Never mixed with the own numbers
- **Status:** approved · **Priority:** MVP · **Since:** CR-0011
- **Requirement:** THE SYSTEM SHALL leave accounts and games of other people out of everything outside the area "Team" and the pages about guests (LOOK).
- **Rationale:** The most important rule of the storage (ADR-0006).
- **Scenarios:**
  - **S1** Given own accounts and any teams, then every page of the area "Solo", the sidebar and the number of stored matches are the same as without the teams, also after an own update and after the teams were deleted.
  - **S2** Given an opponent who already played on a new season's patch, then the season on the own pages does not change because of it.
  - **S3** Given a team player whose account is then added in the sidebar, then it becomes an own account and all its games are loaded (ACC-009).
  - **S4** Given an own account that is also in a team, when it is removed from the sidebar or the team is deleted, then the other one keeps its games. An account that was removed from the sidebar and is in a team stays an own one, so its new games count as stored matches (A-86).

### SET-028 Say quietly what is being fetched
- **Status:** approved · **Priority:** MVP · **Since:** CR-0070
- **Requirement:** WHILE the app fetches something, THE SYSTEM SHALL show in the status bar one small sign with what it is.
- **Rationale:** The boss, 2027-01-01: "a very subtle info".
- **Scenarios:**
  - **S1** Given matches of the own accounts are being loaded, then the sign stands beside the progress and the remaining time.
  - **S2** Given no own update, and players of a team are being loaded, then it names the team, and the progress on hover.
  - **S3** Given only public numbers are being loaded, then it says so without naming each source; the sources stand there on hover.
  - **S4** Given several things at once, then one is named, own accounts first, then teams and guests, then the exchange with the others, then public numbers.
  - **S5** Given it begins or ends, then the buttons at the right end stay where they are, nothing blinks, and a screen reader is not interrupted.
  - **S6** Given the system asks for less motion, then the sign does not move.
  - **S7** Given the exchange with the others, then it says so, and on hover how many matches are given or taken.
  - **S8** Given a guest is being loaded, then it names the guest, and the progress on hover.

## REMOVED

None.
