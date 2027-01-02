# Delta of CR-0120

## ADDED

### SCOUT-063 The tournament games of a team
- **Status:** approved · **Priority:** MVP · **Since:** CR-0120
- **Requirement:** THE SYSTEM SHALL list on SCR-facts, in the part "Tournament stats", the tournament games of each shown team one by one, each to be opened as SCR-game in a tab.
- **Rationale:** The boss, 2027-01-01: "Tournament match history". What a team picked and how it lost its last game says more before a match day than an average.
- **Scenarios:**
  - **S1** Given tournament games of a team (SCOUT-054.S2), then each is a line, the newest first, with won or lost seen from this team, the day, the five champions of this team and the five against them in the order of the lanes, the kills of both, the lead in gold at 15 minutes and the length.
  - **S2** Given more than five games, then the newest five are there, "Show all" brings the others, in this box only, and the same button takes them away again.
  - **S3** Given a line, when it is clicked anywhere or chosen with the keyboard, then the game opens in a tab as GAME-001 says; with Ctrl or the middle mouse button the tab opens behind the page.
  - **S4** Given the own team and a game I played in, then it opens as my game; given any other, then it opens from the player of this team in my role, and without them from the first one of the team who played, top to support; the tab names the champions and the score as always, and the page names this player.
  - **S5** Given the open game, then "Older" and "Newer" go through the games of this team.
  - **S6** Given a game whose gold at 15 minutes is not known, then a dash stands in its place, and the rest of the line is there.
  - **S7** Given a game without a role for one of the champions, then all five are there, and those without a role come last.
  - **S8** Given two teams that played against each other, then the game stands in both boxes, each from its side.
- **Depends on:** SCOUT-054, GAME-001

### MATCH-014 Open a game of a match
- **Status:** approved · **Priority:** MVP · **Since:** CR-0120
- **Requirement:** WHERE a game of a match came from Riot, THE SYSTEM SHALL offer on SCR-match to open it as SCR-game in a tab.
- **Rationale:** After a match day the question is where the game went. The result alone does not say it.
- **Scenarios:**
  - **S1** Given a game filled from Riot (MATCH-009), then "Details" stands beside its result and opens it in a tab, seen from the own team as in SCOUT-063.S4.
  - **S2** Given a game that was entered by hand, or an exercise, then there is no such button.
  - **S3** Given a game that was just found at Riot, then it can be opened at once: what Riot sent is kept, and is not asked for again when the games of the players are loaded.
  - **S4** Given a match with several games from Riot, then "Older" and "Newer" go through them.
  - **S5** Given a game that somebody else of the shared team found and that is not on this PC yet, then the button is not there, and it comes by itself with the game.
  - **S6** Given the open tab, when it is closed, then the match is there as it was left, on the same game.
- **Depends on:** MATCH-009, GAME-001
