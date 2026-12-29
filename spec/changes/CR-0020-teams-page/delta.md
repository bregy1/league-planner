# Delta CR-0020

## ADDED

### SCOUT-031 One open team
- **Status:** approved · **Priority:** MVP · **Since:** CR-0020
- **Requirement:** THE SYSTEM SHALL list all teams on SCR-teams in short, the own one first, and show the players of the chosen one beside the list.
- **Rationale:** The boss, 2026-12-29: "all looks very similar and all is super bloated together"; "I want every team to be openable".
- **Scenarios:**
  - **S1** Given the first visit since the start of the app, then the own team is open; without one, the page leads to entering it, and the team with the next match is open.
  - **S2** Given a team in the list, then it says its name, its league or that no match is planned, and the day of the next match; what waits, fails or is being loaded is said there too.
  - **S3** Given a click on a team, then it is open, and still is after another page was visited.
  - **S4** Given the open team, then "Overview" (`teams.overview`), or "Compare with us" (`teams.compare`) at an enemy while there is a team of ours, and "Change players" stand at its head; renewing, loading the season and deleting stand in the menu beside them.
  - **S5** Given an enemy team with a match to come, then the match can be opened from the page.
  - **S6** Given the smallest window, then the list stands above the open team or beside it, and nothing is cut off.

### SCOUT-032 Players of a team at a glance
- **Status:** approved · **Priority:** MVP · **Since:** CR-0020
- **Requirement:** THE SYSTEM SHALL show each player of the open team as a card with the picture of the champion they play most in their role, the symbol of the role, name, rank, number of games, their three most played champions and their accounts.
- **Rationale:** The boss, 2026-12-29: "players should be more differentiated"; "add an icon instead of the lane text".
- **Scenarios:**
  - **S1** Given a role, then its symbol stands on the card, with the word for the pointer and for screen readers; a suggested role (SCOUT-011) says so there.
  - **S2** Given a click on a card, then SCR-player opens (SCOUT-023), and "Back" leads to the page Teams.
  - **S3** Given the accounts, then they stand at the foot of the card, small and in italics; for "me" it says that all own accounts count.
  - **S4** Given no game and no mastery yet, or no connection for the picture, then the card has a calm ground instead of a picture, and everything else is there.
  - **S5** Given substitutes, then they stand below the five in one row, with symbol, name and champions, and open in the same way.
  - **S6** Given a role without a player, then its card says so and leads to "Change players".

## MODIFIED

### SCOUT-005 Riot ID not found
- **Status:** approved · **Priority:** MVP · **Since:** CR-0011
- **Requirement:** IF Riot does not know a Riot ID of a team, THEN THE SYSTEM SHALL say so at this player, with a field for the correct one.
- **Rationale:** Names are changed often, and pasted lists are old.
- **Scenarios:**
  - **S1** Given a wrong tag, then the other players load, and the card of the player and the team in the list say `teams.notFound`; after the correction this player loads too.
  - **S2** Given no connection or a fault at Riot, then the player is not called "not found"; it is tried again later.
  - **S3** Given a correction to a Riot ID that is in this team already, then nothing is changed and the player says so.

### SCOUT-007 Show how far it is
- **Status:** approved · **Priority:** MVP · **Since:** CR-0011
- **Requirement:** WHILE players of a team are being loaded, THE SYSTEM SHALL show on SCR-teams for each player how many games are loaded, and for the team the expected remaining time.
- **Rationale:** Loading takes minutes, so the player must see that it goes on and when it is done.
- **Scenarios:**
  - **S1** Given 40 of 100 games of a player, then a thin bar on the card shows it, and the words "40 of 100 games" stand there as well; with everything loaded the bar is gone.
  - **S2** Given an own update, no connection or an expired key, then the team says what it is waiting for, also when it is loaded and only new games are looked for.
  - **S3** Given a player with fewer than 30 games in the role after loading, then the card says "few games".
