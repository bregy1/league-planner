# Delta of CR-0103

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
  - **S7** Given no connection and no key, then everything that is stored is shown; Riot is asked only for minutes that are not stored (GAME-006).
  - **S8** Given several open games, then each tab names both champions of the lane and my score, and each game is there as it was left when its tab is chosen again.
  - **S9** Given Ctrl or the middle mouse button, then the tab opens behind the page; given a game that has a tab, then there is no second one.
- **Depends on:** STAT-005, STAT-022, SET-034, SCOUT-023

### GAME-002 Both teams in a table
- **Status:** approved · **Priority:** Later · **Since:** —
- **Requirement:** THE SYSTEM SHALL list all ten players of the game on SCR-game with role, champion, name, score, kill participation, gold, minions and monsters, damage to champions and vision score.
- **Rationale:** The boss, 2026-12-31: both teams with champions, players, score, gold and damage. 2027-01-02: "always mark the highest number for a column, so the max is seen fast"; "Per gold, Turrets, Taken we don't need"; the gold as "a small progress bar with the number on it"; rows "more distinguishable".
- **Scenarios:**
  - **S1** Given a game, then my team stands first, each team in the order of the lanes, the two teams differ in colour and in words, and my own line is marked.
  - **S2** Given a click on a heading, then all ten are sorted by it in one list (SET-013), and the third click brings both teams back.
  - **S3** Given a game whose stored copy has no names, as one from the shared database, then the champions stand alone.
  - **S4** Given a number that is not in the stored copy, then "–" stands there and never 0.
  - **S5** Given the table in any order, then the highest number of each column among all ten is marked, every one of them when several show the same, and in the score it is the kills.
  - **S6** Given a column in which nobody has more than 0, then nothing is marked in it.
  - **S7** Given the gold, then each number stands on a bar in the colour of the team, as long as its share of the highest gold among the ten.
  - **S8** Given the rows, then each has the ground of its team, every second one a little lighter, also when all ten are sorted in one list.

### GAME-006 Load the minutes of one game
- **Status:** approved · **Priority:** Later · **Since:** —
- **Requirement:** WHEN a game that does not have its minutes stored is shown with "Both teams" or "Over time" for half a second, THE SYSTEM SHALL fetch them from Riot with one request.
- **Rationale:** Since 2027-01-02 the lanes at 15 minutes are part of the first look at a game, and a button before them would hide what was asked for. They still cost a request, so a game that is only passed by is not asked for. Only those of this season are loaded beforehand (ACC-014).
- **Scenarios:**
  - **S1** Given such a game, when it is opened, then one request is sent by itself, a line says that Riot is asked, and everything else can be read meanwhile.
  - **S2** Given Riot has answered, then the lanes and the graph are there, and the next time without a request.
  - **S3** Given no Riot key, then nothing is asked, and the line says that it needs one.
  - **S4** Given Riot has the minutes of this game no longer, then the line says so, and it is not asked again, also after a restart.
  - **S5** Given Riot does not answer, then the line says so, with a button to try again, and it is not asked again by itself.
  - **S6** Given "Older" or "Newer" is pressed several times in a row, then only the game that stays is asked for.

## ADDED

### GAME-007 Who won, and by how much
- **Status:** approved · **Priority:** Later · **Since:** CR-0103
- **Requirement:** THE SYSTEM SHALL show above the table of both teams the kills and the gold of the two teams against each other, each as two numbers with one bar split between them.
- **Rationale:** The boss, 2027-01-02: "directly and clearly see total gold vs total gold and total kills vs total kills".
- **Scenarios:**
  - **S1** Given 31 against 18 kills, then both numbers stand at the ends of a bar that is split 31 to 18, each part in the colour of its team, and the same for the gold, with the difference from the view of my team.
  - **S2** Given a number that is not in the stored copy for one of the ten, then that line has "–" and no bar.
  - **S3** Given any view, then "Win" or "Loss" from the view of the player whose game it is stands at the left on a green or red ground, and both team names in the table say it too; given a remake or a game ended by Riot, then that word stands there without a colour.

### GAME-008 The lanes at 15 minutes
- **Status:** approved · **Priority:** Later · **Since:** CR-0103
- **Requirement:** WHEN the minutes of a game with lanes are stored, THE SYSTEM SHALL show beside the sums who was ahead in which lane at 15 minutes, on the map of the Rift and in words.
- **Rationale:** The boss, 2027-01-02: "even a small graphic, like in the draft. The Rift map with the lanes, and shown what lane was super ahead at 15 minutes. So lane winning is seen!"
- **Scenarios:**
  - **S1** Given the minutes, then for top, jungle, mid and bot the map shows the champions of both sides and the lead in gold, in the colour of the side that leads, and the line of the lane is filled further by the side that is ahead.
  - **S2** Given a lead of less than 500 gold, then the lane is "Even"; from 500 on "Ahead" or "Behind"; from 1,500 on "Far ahead" or "Far behind". Bot is ADC and support together, and there it is 1,000 and 2,500.
  - **S3** Given the map, then the same stands beside it in words, a line for each lane with the lead in gold, CS and XP.
  - **S4** Given a game that ended before 15 minutes, then it is the last minute it has, and the heading names that minute.
  - **S5** Given a game without lanes, such as ARAM, then there are the sums and no map.
  - **S6** Given the minutes are not stored, then the line of GAME-006 stands in the place of the lanes.
- **Depends on:** GAME-006, SCOUT-042

### GAME-009 All ten at the left
- **Status:** approved · **Priority:** Later · **Since:** CR-0103
- **Requirement:** WHILE a game is open, THE SYSTEM SHALL show all ten champions at the left of every view, lane by lane, each with score and gold.
- **Rationale:** The boss, 2027-01-02: "In the game, would be nice to see like all champs and small overview on the left side."
- **Scenarios:**
  - **S1** Given any of the views, then the two opponents of each lane stand beside each other, mine at the left, with picture, score and gold in thousands, and my own champion is marked.
  - **S2** Given a game without lanes, then the five of each team stand below each other in the order of Riot.
  - **S3** Given a window below 1,100 px, then the same stands in one row above the view, so that the view keeps its width.
  - **S4** Given the page is scrolled, then the column stays in sight.
