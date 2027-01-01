# Delta of CR-0090

## ADDED

### SET-034 Tab or "Back"
- **Status:** approved · **Priority:** MVP · **Since:** CR-0090
- **Requirement:** WHEN something is opened from a page, THE SYSTEM SHALL open it either in a tab or in the same place with "Back", and never with both.
- **Rationale:** The boss, 2027-01-01: "It needs to be carefully balanced and decided where to use what." A player is somebody to keep beside the page; a champion or a match is a detail to look into and leave again.
- **Scenarios:**
  - **S1** Given a player is opened in the area Team, then they stand in a tab without "Back", and the first tab is the page.
  - **S2** Given a champion is opened on a profile in a tab, then it takes the place of the profile in this tab, with "Back" to it.
  - **S3** Given the counter pick is opened against a champion from Strengths, Synergies, Blind pick or a profile, then it has "Back", which leads to that page, and to the tab, as it was left. Once another page was opened, the counter pick has no "Back" any more.
  - **S4** Given a tab, then its X stands inside it beside the name, smaller and without a frame of its own.
- **Depends on:** SCOUT-023, STAT-015

## MODIFIED

### SCOUT-023 Details of a player
- **Status:** approved · **Priority:** MVP · **Since:** CR-0015
- **Requirement:** WHEN the player clicks the name of a player on SCR-facts or SCR-match, or a champion of theirs on SCR-facts, THE SYSTEM SHALL open SCR-player in a tab, with all champions of this player and the details of the chosen one.
- **Rationale:** The boss, 2026-12-28: "it opens and has a clear back button or optionally can be opened in a new tab which sticks around and can be closed manually only"; 2026-12-31: "we have a maximum of 5 tabs, so we don't want this browser mess".
- **Scenarios:**
  - **S1** Given a click on a player, then their most played champion is chosen; given a click on a champion, then this one.
  - **S2** Given the first tab, then the page is there as it was left. Given the X of a tab, then this tab closes; when it was the one shown, the page comes back as it was left, with the keyboard on what was clicked there. A tab has no "Back" (SET-034).
  - **S3** Given a click on a player, then their tab opens above the pages of the area Team and is shown, also when they had one already; with Ctrl or the middle mouse button it opens behind the page. It stays until it is closed by hand, another one takes its place (S9) or the app is closed, also when another page is opened. While a tab is shown, no entry of the sidebar is marked.
  - **S4** Given a champion, then the page shows games, share, win rate, how well the player plays it, mastery, games of the last 14 days and the last game; for an enemy also the ban value and our answers (SCOUT-016), for one of us how it stands against the opponent (SCOUT-017).
  - **S5** Given SCR-player, then its head has the colour of the team and says the name, the team and the role in large letters; a player of the own team looks different from one of another team also without colour.
  - **S6** Given champions as in SCOUT-012.S12, then they stand at the end of the list of the player, and the list can be sorted by mastery.
  - **S7** Given one of us, then there is one tab for this player, no matter against which enemy team it was opened, and it stays when that team is deleted.
  - **S8** Given a profile and SCR-player of the same person are both kept in tabs, then these are two tabs, and their names tell them apart.
  - **S9** Given the page and four players in tabs, when another player is opened, then the tab that was opened last makes room for it, the page and the other three stay, and the row says whose tab was closed.

### SCOUT-037 Profile of a player
- **Status:** approved · **Priority:** MVP · **Since:** CR-0030
- **Requirement:** WHEN the player opens a player on SCR-teams, THE SYSTEM SHALL show SCR-profile: ranks, record, past seasons, champions, roles and last games of this player, in the form and by the rules of SCR-overview.
- **Rationale:** The boss, 2026-12-31: "If it is one account, it is just a 'virtual' profile, right, and data is displayed the same"; "we want to use the same component, right".
- **Scenarios:**
  - **S1** Given a player with several accounts, then the accounts stand in the sidebar with rank and tick, all ticked at first, and every number of the page follows the ticked ones; "All" ticks them again.
  - **S2** Given a player with one account, then it stands there in the same way.
  - **S3** Given a champion of the profile, when it is clicked, then SCR-champion opens with the numbers of this player and their ticked accounts, and "Back" leads to the profile as it was left.
  - **S4** Given a profile, then nothing on it compares the player with a player or a team.
  - **S5** Given one of us that is "me", then the profile has all own accounts; ticks there do not change the ticks of the area Solo.
  - **S6** Given the period or the queue is changed on a profile, then the pages of the area Solo keep theirs.
  - **S7** Given no stored game that counts, then the page says whether games are still to come, and shows rank and accounts all the same.
  - **S8** Given a profile, then it stands in a tab by the rules of SCOUT-023.S2, S3 and S9, its head says the name of the player, and it keeps its ticks and filters there.

### STAT-038 All accounts side by side
- **Status:** approved · **Priority:** MVP · **Since:** CR-0058
- **Requirement:** WHEN "All accounts" (`profile.accounts`) is chosen on a profile with more than one account, THE SYSTEM SHALL show one row for each account, one row for the ticked ones together, and the champions played most by account.
- **Rationale:** The boss, 2026-12-31: "an account overview page within the profile is an idea, so where all accounts similar to reality check get combined", and yes to the preview the same day.
- **Scenarios:**
  - **S1** Given a profile with four accounts, then "Profile | All accounts" stands at the right over the picture; with one account the switch is not there. On the profile of a player of a team, "Strengths" stands in the same switch (STAT-039.S4).
  - **S2** Given the table, then each row has the account, "main" or "smurf account" as elsewhere, level, rank in Solo and Flex, peak in Solo, games with their share, record, win rate, KDA, main role, the three champions played most, the time in game and the day of the last game; every column with a value to compare sorts.
  - **S3** Given an account that is not ticked, then its row stands below the others, dimmed, with "not ticked", and the row "Combined, 3 accounts" does not count it.
  - **S4** Given the row "Combined, 3 accounts", then games, record, win rate, KDA, role, champions and time are sums of the ticked accounts, the ranks are the highest ones, and level, peak and last game stay empty.
  - **S5** Given "Champions by account", then the ten champions played most have a combined column first and one column for each ticked account, each with win rate and games; "–" means never played there.
  - **S6** Given a queue tab or a season, then both tables count only its games.
  - **S7** Given the name of an account is clicked, then only this account is ticked, and "Profile" shows it (STAT-035).
  - **S8** Given a player of a team, then the same view stands on their profile, with their accounts and their own ticks.
  - **S9** Given a narrow window, then columns drop out, the least important first, and nothing is cut off; the name, the rank in Solo, games, record and win rate always stay.
- **Depends on:** STAT-030, STAT-036, STAT-037, REAL-002

### STAT-039 The page Strengths
- **Status:** approved · **Priority:** MVP · **Since:** CR-0067
- **Requirement:** THE SYSTEM SHALL have a page "Strengths" (`nav.strengths`) in place of Statistics, which compares the player with the direct lane opponents of the same games, one role at a time.
- **Rationale:** The boss, 2026-12-31: "a general strengths and weaknesses". Another role has other numbers, so they are never mixed.
- **Scenarios:**
  - **S1** Given games in four roles, then the role with the most games is chosen at first, and each role stands there with its number of games.
  - **S2** Given another role, queue tab or season, then every box of the page counts exactly those games.
  - **S3** Given several ticked accounts, then their games are counted together, and the head of each box carries the mark of STAT-037.S8.
  - **S4** Given the profile of a player of a team, then one switch "Profile | All accounts | Strengths" stands at the right over the picture, on all three in the same place, and "Strengths" shows the same page for them with their own ticks, queue and season. The head of the page has no button for it. With one account "All accounts" is not there.
  - **S5** Given a game that Riot names no role or no lane opponent for, then it does not count here.
  - **S6** Given no counted game, then the page says so as STAT-006 does; given games match the filters but none of them has a lane opponent, then it says that, without a button that changes nothing.
- **Depends on:** STAT-001, STAT-002, STAT-032, STAT-036, STAT-037, SCOUT-037

## REMOVED

None.
