# Delta of CR-0030

## ADDED

### SCOUT-037 Profile of a player
- **Status:** approved · **Priority:** MVP · **Since:** CR-0030
- **Requirement:** WHEN the player opens a player on SCR-teams, THE SYSTEM SHALL show SCR-profile: the highest rank, the key numbers, the most played champions, queues, roles and last games of this player, in the form and by the rules of SCR-overview.
- **Rationale:** The boss, 2026-12-31: "If it is one account, it is just a 'virtual' profile, right, and data is displayed the same."
- **Scenarios:**
  - **S1** Given a player with several accounts, then the accounts stand in the sidebar with rank and tick, all ticked at first, and every number of the page follows the ticked ones; "All" ticks them again.
  - **S2** Given a player with one account, then it stands there in the same way.
  - **S3** Given a champion of the profile, when it is clicked, then SCR-champion opens with the numbers of this player and their ticked accounts, and "Back" leads to the profile as it was left.
  - **S4** Given a profile, then nothing on it compares the player with a player or a team.
  - **S5** Given one of us that is "me", then the profile has all own accounts; ticks there do not change the ticks of the area Solo.
  - **S6** Given the period or the queue is changed on a profile, then the pages of the area Solo keep theirs.
  - **S7** Given no stored game that counts, then the page says whether games are still to come, and shows rank and accounts all the same.
  - **S8** Given "Back", then SCR-teams is as it was left, and the keyboard is on the player who was opened. Given Ctrl and a click, the middle mouse button or "Keep open in a tab", then the profile stays in a tab by the rules of SCOUT-023.S3.

## MODIFIED

### SCOUT-021 Two areas in the sidebar
- **Status:** approved · **Priority:** MVP · **Since:** CR-0011
- **Requirement:** THE SYSTEM SHALL offer a switch between the areas "Solo" and "Team" at the top of the sidebar, each with its own pages.
- **Rationale:** `../design/direction.md`, rule 2.
- **Scenarios:**
  - **S1** Given the area "Solo" on the page Statistics, when the player switches to "Team" and back, then Statistics is open again.
  - **S2** Given the area "Team", then the own accounts are not shown in the sidebar, because they do not filter anything there; only an open profile shows the accounts of its player (SCOUT-037.S1).

### SCOUT-023 Details of a player
- **Status:** approved · **Priority:** MVP · **Since:** CR-0015
- **Requirement:** WHEN the player clicks the name of a player on SCR-facts or SCR-match, or a champion of theirs on SCR-facts, THE SYSTEM SHALL open SCR-player with all champions of this player and the details of the chosen one.
- **Rationale:** The boss, 2026-12-28: "it opens and has a clear back button or optionally can be opened in a new tab which sticks around and can be closed manually only"; 2026-12-31: comparing happens in one place only.
- **Scenarios:**
  - **S1** Given a click on a player, then their most played champion is chosen; given a click on a champion, then this one.
  - **S2** Given "Back" or the X at the head, then the page they came from is as it was left, and the keyboard is on what was clicked.
  - **S3** Given Ctrl and a click, the middle mouse button or "Keep open in a tab", then the player gets a tab above the pages of the area Team; it stays until it is closed by hand or the app is closed, also when another page is opened. While a tab is open, no entry of the sidebar is marked.
  - **S4** Given a champion, then the page shows games, share, win rate, how well the player plays it, mastery, games of the last 14 days and the last game; for an enemy also the ban value and our answers (SCOUT-016), for one of us how it stands against the opponent (SCOUT-017).
  - **S5** Given SCR-player, then its head has the colour of the team and says the name, the team and the role in large letters; a player of the own team looks different from one of another team also without colour.
  - **S6** Given champions as in SCOUT-012.S12, then they stand at the end of the list of the player, and the list can be sorted by mastery.
  - **S7** Given one of us, then there is one tab for this player, no matter against which enemy team it was opened, and it stays when that team is deleted.
  - **S8** Given a profile and SCR-player of the same person are both kept in tabs, then these are two tabs, and their names tell them apart.

### SCOUT-025 One team or two
- **Status:** approved · **Priority:** MVP · **Since:** CR-0019
- **Requirement:** THE SYSTEM SHALL let the player choose on SCR-facts one team, and a second one to compare it with.
- **Rationale:** The boss, 2026-12-29: "I like to first select teams again. Per default just my own team is selected … 2 teams as maximum, and compare them always"; 2026-12-30: "i just want to see the enemy, i just hide mine"; 2026-12-31: the page needs a name that says what it does.
- **Scenarios:**
  - **S1** Given the first visit since the start of the app, then the own team is chosen and no second one; the team of the next match is offered as the second one.
  - **S2** Given two teams, then either can be changed to any other team and the second one removed; the choice stays while the app is open.
  - **S3** Given the own team is one of the two, then it always stands first, left or on top, and is called "we" in every sentence; of two enemy teams the first chosen one stands first, and both are called by their names.
  - **S4** Given "Face-off" (`nav.facts`) at a team on SCR-teams or at a match, then the page opens with the own team and this one.
  - **S5** Given no own team, then the page leads to entering it, and other teams can be chosen all the same.
  - **S6** Given no second team, any second team, or one with a long name, then the boxes of both teams keep their place, width and height.
  - **S7** Given two teams, when "Hide" is chosen at one of them, then the page is the one of the other team alone, and the hidden team stays in its box with "Show", which brings it back. Only one of the two can be hidden.
  - **S8** Given the sidebar and the head of the page, then the page is called "Face-off", and its symbol shows two sides against each other.

### SCOUT-031 One open team
- **Status:** approved · **Priority:** MVP · **Since:** CR-0020
- **Requirement:** THE SYSTEM SHALL list all teams on SCR-teams in short, the own one first, and show the players of the chosen one beside the list.
- **Rationale:** The boss, 2026-12-29: "all looks very similar and all is super bloated together"; "I want every team to be openable".
- **Scenarios:**
  - **S1** Given the first visit since the start of the app, then the own team is open; without one, the page leads to entering it, and the team with the next match is open.
  - **S2** Given a team in the list, then it says its name, its league or that no match is planned, and the day of the next match; what waits, fails or is being loaded is said there too.
  - **S3** Given a click on a team, then it is open, and still is after another page was visited.
  - **S4** Given the open team, then "Face-off" (`nav.facts`), which leads to SCR-facts (SCOUT-025.S4), and "Change players" stand at its head; renewing, loading the season and deleting stand in the menu beside them.
  - **S5** Given an enemy team with a match to come, then the match can be opened from the page.
  - **S6** Given the smallest window, then the list stands above the open team or beside it, and nothing is cut off.

### SCOUT-032 Players of a team at a glance
- **Status:** approved · **Priority:** MVP · **Since:** CR-0020
- **Requirement:** THE SYSTEM SHALL show each player of the open team as a card with the picture of the champion they play most in their role, the symbol of the role, name, rank, number of games, their three most played champions and their accounts.
- **Rationale:** The boss, 2026-12-29: "players should be more differentiated"; "add an icon instead of the lane text".
- **Scenarios:**
  - **S1** Given a role, then its symbol stands on the card, with the word for the pointer and for screen readers; a suggested role (SCOUT-011) says so there.
  - **S2** Given a click on a card, then the profile of the player opens (SCOUT-037), and "Back" leads to the page Teams.
  - **S3** Given the accounts, then they stand at the foot of the card, small and in italics; for "me" it says that all own accounts count.
  - **S4** Given no game and no mastery yet, or no connection for the picture, then the card has a calm ground instead of a picture, and everything else is there.
  - **S5** Given substitutes, then they stand below the five in one row, with symbol, name and champions, and open in the same way.
  - **S6** Given a role without a player, then its card says so and leads to "Change players".
