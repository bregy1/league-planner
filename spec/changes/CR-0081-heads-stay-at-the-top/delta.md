# Delta of CR-0081

## ADDED

### SET-033 What steers a page stays at the top
- **Status:** approved · **Priority:** MVP · **Since:** CR-0081
- **Requirement:** WHILE a page is scrolled down, THE SYSTEM SHALL keep what steers its content in view at the top: its tabs or else its head, and the filters of what is shown.
- **Rationale:** The boss, 2027-01-01: "Make only the body of the pages scrollable, otherwise super annoying since pages get big."
- **Scenarios:**
  - **S1** Given a page with tabs or parts, then these stay and its head scrolls away; given a page without, then its head stays, with its filters and the way back.
  - **S2** Given Face-off, part "Champions", then the choice of the side and of blindable or counter picks stays below the parts, and below it whose list each of the five is.
  - **S3** Given Synergies, then the filters of each part stay below the parts, and the headings of its table or lists below the filters.
  - **S4** Given a window so narrow that a row needs two lines, then what stays below it begins where it ends, and nothing is covered.
  - **S5** Given a page with a large picture, then the picture begins behind the head as before, and the text of the head can be read over everything that passes below it.
  - **S6** Given a window lower than 480 px, as with a large zoom, then only the players in tabs or the head stay.
- **Depends on:** SCOUT-052, SET-013

## MODIFIED

### SCOUT-052 The tabs stay at the top
- **Status:** approved · **Priority:** MVP · **Since:** CR-0079
- **Requirement:** WHILE a page of the area Team is scrolled down, THE SYSTEM SHALL keep its rows of tabs in view at the top, one below the other.
- **Rationale:** The boss, 2027-01-01: "I want to always swap between player or whatever even when scrolled down."
- **Scenarios:**
  - **S1** Given opened players, then the row with the page and the players stands at the top of every page of the area, always one line high; names that have no room are cut and can be read in full with the mouse on them. Whose tab was closed (SCOUT-023.S9) stands directly below it.
  - **S2** Given Face-off or Synergies, then the parts stand below it, and the head of the page scrolls away. In the part "Players" the choice of the role stands below the parts; the filters of the other parts: SET-033.
  - **S3** Given the profile of a player, then the tabs of the queues, and on "Strengths" the roles too, stand below the row of players.
  - **S4** Given another part is chosen further down, then it begins with its first line below the tabs, and not somewhere in the middle.
  - **S5** Given the keyboard, then what has the focus is never hidden behind the tabs.
  - **S6** Given a window lower than 480 px, as with a large zoom, then the parts and the roles scroll away, and the row of the players stays.
- **Depends on:** SCOUT-023, SCOUT-025, SYN-001, STAT-035
