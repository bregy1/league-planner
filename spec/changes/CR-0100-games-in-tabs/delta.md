# Delta of CR-0100

## MODIFIED

### GAME-001 Open a game from a list
- **Status:** approved · **Priority:** Later · **Since:** —
- **Requirement:** WHEN a game in a list of games is chosen, THE SYSTEM SHALL show SCR-game with this game in a tab.
- **Rationale:** The boss, 2026-12-31: "We also will have at some point to add the details for matches in the last played overview". 2027-01-02: "I actually want matches to be opened in a new tab, so I can open multiple matches".
- **Scenarios:**
  - **S1** Given the last games on SCR-overview, when one is chosen, then its tab opens and is shown, and SCR-game names my champion, the lane opponent, won or lost, my score, queue, role, length and day.
  - **S2** Given it was opened from SCR-champion or from a profile in a tab, when its tab is closed, then that page or that tab is there as it was left, with its scroll position.
  - **S3** Given "Older" or "Newer", then the next game of the same list is shown in the same tab with the same value, the tab has its name, and at the end of the list the button is off.
  - **S4** Given an open game, when a page is chosen in the sidebar, then that page shows itself and the tab of the game stays in the row.
  - **S5** Given an Arena game, then it cannot be opened, because it has no two teams.
  - **S6** Given a stored game that cannot be read, then the page says so and the tab can be closed.
  - **S7** Given no connection and no key, then everything that is stored is shown: opening a game never asks Riot.
  - **S8** Given several open games, then each tab names both champions of the lane and my score, and each game is there as it was left when its tab is chosen again.
  - **S9** Given Ctrl or the middle mouse button, then the tab opens behind the page; given a game that has a tab, then there is no second one.
- **Depends on:** STAT-005, STAT-022, SET-034, SCOUT-023

### SET-034 Tab or "Back"
- **Status:** approved · **Priority:** MVP · **Since:** CR-0090
- **Requirement:** WHEN something is opened from a page, THE SYSTEM SHALL open it either in a tab or in the same place with "Back", and never with both.
- **Rationale:** The boss, 2027-01-01: "It needs to be carefully balanced and decided where to use what." A player is somebody to keep beside the page, and so is a game since 2027-01-02, because one compares several; a champion is a detail to look into and leave again.
- **Scenarios:**
  - **S1** Given a player is opened in the area Team, then they stand in a tab without "Back", and the first tab is the page.
  - **S2** Given a champion is opened on a profile in a tab, then it takes the place of the profile in this tab, with "Back" to it.
  - **S3** Given the counter pick is opened against a champion from Strengths, Synergies, Blind pick or a profile, then it has "Back", which leads to that page, and to the tab, as it was left. Once another page was opened, the counter pick has no "Back" any more.
  - **S4** Given a tab, then its X stands inside it beside the name, smaller and without a frame of its own.
  - **S5** Given a game is opened from a list in the area Solo or Team, then it stands in a tab without "Back", in the row of that area.
- **Depends on:** SCOUT-023, STAT-015

### SCOUT-023 Details of a player
- **Status:** approved · **Priority:** MVP · **Since:** CR-0015
- **Requirement:** WHEN the player clicks the name of a player on SCR-facts or SCR-match, or a champion of theirs on SCR-facts, THE SYSTEM SHALL open SCR-player in a tab, with all champions of this player and the details of the chosen one.
- **Rationale:** The boss, 2026-12-28: "it opens and has a clear back button or optionally can be opened in a new tab which sticks around and can be closed manually only"; 2026-12-31: "we have a maximum of 5 tabs, so we don't want this browser mess".
- **Scenarios:**
  - **S1** Given a click on a player, then their most played champion is chosen; given a click on a champion, then this one.
  - **S2** Given the first tab, then the page is there as it was left. Given the X of a tab, then this tab closes; when it was the one shown, the page comes back as it was left, or for a game the tab it was opened from (GAME-001.S2), with the keyboard on what was clicked there. A tab has no "Back" (SET-034).
  - **S3** Given a click on a player, then their tab opens above the pages of the area Team and is shown, also when they had one already; with Ctrl or the middle mouse button it opens behind the page. It stays until it is closed by hand, another one takes its place (S9) or the app is closed, also when another page is opened. While a tab is shown, no entry of the sidebar is marked.
  - **S4** Given a champion, then the page shows games, share, win rate, how well the player plays it, mastery, games of the last 14 days and the last game; for an enemy also the ban value and our answers (SCOUT-016), for one of us how it stands against the opponent (SCOUT-017).
  - **S5** Given SCR-player, then its head has the colour of the team and says the name, the team and the role in large letters; a player of the own team looks different from one of another team also without colour.
  - **S6** Given champions as in SCOUT-012.S12, then they stand at the end of the list of the player, and the list can be sorted by mastery.
  - **S7** Given one of us, then there is one tab for this player, no matter against which enemy team it was opened, and it stays when that team is deleted.
  - **S8** Given a profile and SCR-player of the same person are both kept in tabs, then these are two tabs, and their names tell them apart.
  - **S9** Given the page and four players or games in tabs, when another one is opened, then the tab that was opened last makes room for it, but never the profile on which a game was clicked; the page and the other three stay, and the row says whose tab was closed.
