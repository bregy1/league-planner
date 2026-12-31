# Delta of CR-0035

## MODIFIED

### SCOUT-023 Details of a player
- **Status:** approved · **Priority:** MVP · **Since:** CR-0015
- **Requirement:** WHEN the player clicks the name of a player on SCR-facts or SCR-match, or a champion of theirs on SCR-facts, THE SYSTEM SHALL open SCR-player in a tab, with all champions of this player and the details of the chosen one.
- **Rationale:** The boss, 2026-12-28: "it opens and has a clear back button or optionally can be opened in a new tab which sticks around and can be closed manually only"; 2026-12-31: "we have a maximum of 5 tabs, so we don't want this browser mess".
- **Scenarios:**
  - **S1** Given a click on a player, then their most played champion is chosen; given a click on a champion, then this one.
  - **S2** Given "Back", then the page they came from is as it was left, the keyboard is on what was clicked, and the tab stays. Given the X at the head or in the row, then the tab closes as well.
  - **S3** Given a click on a player, then their tab opens above the pages of the area Team and is shown, also when they had one already; with Ctrl or the middle mouse button it opens behind the page. It stays until it is closed by hand, another one takes its place (S9) or the app is closed, also when another page is opened. While a tab is shown, no entry of the sidebar is marked.
  - **S4** Given a champion, then the page shows games, share, win rate, how well the player plays it, mastery, games of the last 14 days and the last game; for an enemy also the ban value and our answers (SCOUT-016), for one of us how it stands against the opponent (SCOUT-017).
  - **S5** Given SCR-player, then its head has the colour of the team and says the name, the team and the role in large letters; a player of the own team looks different from one of another team also without colour.
  - **S6** Given champions as in SCOUT-012.S12, then they stand at the end of the list of the player, and the list can be sorted by mastery.
  - **S7** Given one of us, then there is one tab for this player, no matter against which enemy team it was opened, and it stays when that team is deleted.
  - **S8** Given a profile and SCR-player of the same person are both kept in tabs, then these are two tabs, and their names tell them apart.
  - **S9** Given the page and four players in tabs, when another player is opened, then the tab that was opened last makes room for it, the page and the other three stay, and the row says whose tab was closed.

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
  - **S8** Given "Back", then the page beside the tab, such as SCR-teams, is as it was left, and the keyboard is on the player who was opened. The head of the profile names this page. The profile stands in a tab by the rules of SCOUT-023.S2, S3 and S9, and keeps its ticks and filters there.
