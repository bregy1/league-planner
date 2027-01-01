# Delta of CR-0089

## MODIFIED

### SCOUT-021 Two areas in the sidebar
- **Status:** approved · **Priority:** MVP · **Since:** CR-0011
- **Requirement:** THE SYSTEM SHALL offer a switch between the areas "Solo" and "Team" at the top of the sidebar, each with its own pages.
- **Rationale:** `../design/direction.md`, rule 2. The boxes: the boss, 2027-01-01.
- **Scenarios:**
  - **S1** Given the area "Solo" on the page Statistics, when the player switches to "Team" and back, then Statistics is open again.
  - **S2** Given the area "Team", then the own accounts are not shown in the sidebar, because they do not filter anything there; only an open profile shows the accounts of its player (SCOUT-037.S1).
  - **S3** Given any page, then the sidebar has a box with the switch and the pages of the chosen area, and a box "Library" at its bottom, in the same place in both areas.
  - **S4** Given a page of the area "Solo" that counts the ticked accounts, then they have a box of their own between the two; on "Docs", "About" and the settings, which count none, there is no such box, and the ticks stay as they were.

## ADDED

None.

## REMOVED

None.
