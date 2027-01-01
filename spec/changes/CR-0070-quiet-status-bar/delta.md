# Delta of CR-0070

## ADDED

### SET-028 Say quietly what is being fetched
- **Status:** approved · **Priority:** MVP · **Since:** CR-0070
- **Requirement:** WHILE the app fetches something, THE SYSTEM SHALL show in the status bar one small sign with what it is.
- **Rationale:** The boss, 2027-01-01: "a very subtle info".
- **Scenarios:**
  - **S1** Given matches of the own accounts are being loaded, then the sign stands beside the progress and the remaining time.
  - **S2** Given no own update, and players of a team are being loaded, then it names the team, and the progress on hover.
  - **S3** Given only public numbers are being loaded, then it says so without naming each source; the sources stand there on hover.
  - **S4** Given several things at once, then one is named, own accounts first, then teams, then public numbers.
  - **S5** Given it begins or ends, then the buttons at the right end stay where they are, nothing blinks, and a screen reader is not interrupted.
  - **S6** Given the system asks for less motion, then the sign does not move.

## MODIFIED

### SET-005 State of the sources
- **Status:** approved · **Priority:** MVP · **Since:** CR-0001
- **Requirement:** THE SYSTEM SHALL show on every page the game patch, the number of stored matches, and which sources do not work.
- **Rationale:** The player must know how fresh the numbers are (design rule 7), and only what does not work needs attention (boss, 2027-01-01).
- **Scenarios:**
  - **S1** Given every source that was asked has answered, when any page is open, then the status bar has one quiet entry for all of them, "Sources okay".
  - **S2** Given the last request to Riot failed, then the status bar says "Riot not working" in text, not only by colour, and "all others okay".
  - **S3** Given a source that was never asked, then the status bar does not mention it, and SCR-settings says `source.never`.
  - **S4** Given a window of 1366 px with two sources that do not work, then the bar is one line high; with more than two it says how many there are, and names them on hover and for screen readers.
  - **S5** Given a click on this entry, then SCR-settings opens with the list of the sources in view: for each its state, the time of its last successful answer and, when it does not work, the reason and the time.
  - **S6** Given the source answers again, then it is gone from the status bar without a click.

## REMOVED

None.
