# Delta of CR-0079

## ADDED

### SCOUT-052 The tabs stay at the top
- **Status:** approved · **Priority:** MVP · **Since:** CR-0079
- **Requirement:** WHILE a page of the area Team is scrolled down, THE SYSTEM SHALL keep its rows of tabs in view at the top, one below the other.
- **Rationale:** The boss, 2027-01-01: "I want to always swap between player or whatever even when scrolled down."
- **Scenarios:**
  - **S1** Given opened players, then the row with the page and the players stands at the top of every page of the area, always one line high; names that have no room are cut and can be read in full with the mouse on them. Whose tab was closed (SCOUT-023.S9) stands directly below it.
  - **S2** Given Face-off or Synergies, then the parts stand below it, and the head of the page scrolls away. In the part "Players" the choice of the role stands below the parts.
  - **S3** Given the profile of a player, then the tabs of the queues, and on "Strengths" the roles too, stand below the row of players.
  - **S4** Given another part is chosen further down, then it begins with its first line below the tabs, and not somewhere in the middle.
  - **S5** Given the keyboard, then what has the focus is never hidden behind the tabs.
  - **S6** Given a window lower than 480 px, as with a large zoom, then the parts and the roles scroll away, and the row of the players stays.
- **Depends on:** SCOUT-023, SCOUT-025, SYN-001, STAT-035
