# One game in detail (`GAME`)

What happened in this game, for all ten players, without leaving the app.

- **Journeys:** none yet · **Screens:** SCR-game · **NFRs:** NFR-PERF-001, NFR-OFFL-001, NFR-ACC-001, NFR-INTL-001
- **Preview:** `design/mockups/game.html`

"My" stands for the player whose list of games it was opened from: on a profile of somebody else it is that player.

## Requirements

### GAME-001 Open a game from a list
- **Status:** approved · **Priority:** Later · **Since:** —
- **Requirement:** WHEN a game in a list of games is chosen, THE SYSTEM SHALL show SCR-game with this game in the place of the page it was chosen on.
- **Rationale:** The boss, 2026-12-31: "We also will have at some point to add the details for matches in the last played overview". 2027-01-01: "a mix of tabs and back buttons", and details open in the same tab with a way back.
- **Scenarios:**
  - **S1** Given the last games on SCR-overview, when one is chosen, then SCR-game names my champion, the lane opponent, won or lost, my score, queue, role, length and day.
  - **S2** Given it was opened from SCR-champion or from a profile in a tab, when "Back" is chosen, then that page is there as it was left, with its scroll position.
  - **S3** Given "Older" or "Newer", then the next game of the same list is shown with the same value, and at the end of the list the button is off.
  - **S4** Given an open game, when a page is chosen in the sidebar, then that page shows itself and the game is closed.
  - **S5** Given an Arena game, then it cannot be opened, because it has no two teams.
  - **S6** Given a stored game that cannot be read, then the page says so and "Back" works.
  - **S7** Given no connection and no key, then everything works: Riot is never asked.
- **Depends on:** STAT-005, STAT-022, SET-034

### GAME-002 Both teams in a table
- **Status:** approved · **Priority:** Later · **Since:** —
- **Requirement:** THE SYSTEM SHALL list all ten players of the game on SCR-game with role, champion, name, score, kill participation, gold, minions and monsters, damage to champions, damage per gold, damage to turrets, damage taken and vision score.
- **Rationale:** The boss, 2026-12-31: both teams with champions, players, score, gold, damage and the rest of the values.
- **Scenarios:**
  - **S1** Given a game, then my team stands first, each team in the order of the lanes, the two teams differ in colour and in words, and my own line is marked.
  - **S2** Given a click on a heading, then all ten are sorted by it in one list (SET-013), and the third click brings both teams back.
  - **S3** Given a game whose stored copy has no names, as one from the shared database, then the champions stand alone.
  - **S4** Given a number that is not in the stored copy, then "–" stands there and never 0.

### GAME-003 One value for all ten as bars
- **Status:** approved · **Priority:** Later · **Since:** —
- **Requirement:** WHEN a value of the table below is chosen on SCR-game, THE SYSTEM SHALL show it as one bar for each of the ten players.
- **Rationale:** The boss, 2026-12-30: "a big graph, with selectable sections", and "very rarely makes sense to select multiple infos", so one value at a time.
- **Scenarios:**
  - **S1** Given the list of values, then each has my place among the ten beside it, where 1 is the highest number.
  - **S2** Given a value that can be added up, then the sums of both teams stand above the bars, and it can be shown in total, per minute or as the share of the team.
  - **S3** Given "By lane", then the two opponents of each lane stand together with the difference from the view of my team; given a game without lanes, such as ARAM, then this order is not offered.
  - **S4** Given a player is clicked, then they are left out of the bars, the scale and the sums, and can be brought back one by one or all at once.
  - **S5** Given another game is opened, then value, form and order are as they were chosen, until the app is closed.
  - **S6** Given a value that the stored copy does not have for any player, then it cannot be chosen, and a line says that the shared copy of this game has fewer numbers.

| Group | Value | Added up | From Riot's answer |
|---|---|---|---|
| Gold and farm | Gold earned | yes | `goldEarned` |
| | Minions and monsters | yes | `totalMinionsKilled` + `neutralMinionsKilled` |
| | Largest CS lead on the lane opponent | no | `maxCsAdvantageOnLaneOpponent` |
| Fights | Damage to champions | yes | `totalDamageDealtToChampions` |
| | Damage per gold | no | damage to champions ÷ gold earned |
| | Kill participation | no | (kills + assists) ÷ kills of the team |
| | Kills, deaths, assists | yes | `kills`, `deaths`, `assists` |
| | Solo kills | yes | `soloKills` |
| | Time dead | no | `totalTimeSpentDead` |
| Objectives | Damage to turrets | yes | `damageDealtToTurrets` |
| | Damage to epic monsters | yes | `damageDealtToObjectives` − `damageDealtToTurrets` |
| Front line | Damage taken | yes | `totalDamageTaken` |
| | Damage blocked | yes | `damageSelfMitigated` |
| | Crowd control | no | `timeCCingOthers` |
| Vision and help | Vision score | yes | `visionScore` |
| | Wards placed, wards destroyed | yes | `wardsPlaced`, `wardsKilled` |
| | Control wards bought | yes | `visionWardsBoughtInGame` |
| | Healing and shields for teammates | yes | `totalHealsOnTeammates` + `totalDamageShieldedOnTeammates` |

### GAME-004 My usual value as a mark
- **Status:** approved · **Priority:** Later · **Since:** —
- **Requirement:** WHILE a value is shown as bars, THE SYSTEM SHALL mark on my bar my average of it over my newest 20 other counted games with the same champion in the same role.
- **Rationale:** The boss, 2026-12-30, on the idea of this mark: "I like the enhancements". A number of one game says little without knowing what is normal.
- **Scenarios:**
  - **S1** Given 12 such games, then the mark stands at their average, and a line says the average, the number of games and the difference in this game.
  - **S2** Given fewer than 5 such games with this value, then there is no mark, and the line says that there are too few.
  - **S3** Given "per minute" or "share of the team", then each game is worked out in that form first, and the average is over the games.
  - **S4** Given a game that does not count, such as a normal or ARAM game or a remake, then there is no mark and no line.
  - **S5** Given several ticked accounts of the same player, then the games of all of them count.
  - **S6** Given a lane opponent, then the same line names the difference to them.
- **Depends on:** GAME-003, STAT-002

### GAME-005 The lead over the minutes
- **Status:** approved · **Priority:** Later · **Since:** —
- **Requirement:** WHEN "Over time" is chosen on SCR-game, THE SYSTEM SHALL show the lead in gold, experience or CS at every minute of the game as one line around zero.
- **Rationale:** The boss, 2026-12-30: "game graphs … basically like in the league client". Where a game was won or thrown is the question that ten bars do not answer.
- **Scenarios:**
  - **S1** Given the minutes of the game are stored, then the line stands above zero while my team leads and below while the enemy team does, with the colour of the team that leads, and the highest lead of each side is named with its minute, unless it is less than a tenth of the other one.
  - **S2** Given "My lane", then it is the lead over my lane opponent; given a game without lanes, then this choice is not offered.
  - **S3** Given a minute is pointed at with the mouse or chosen with the arrow keys, then a line above the graph names the minute, the number of both sides and the lead. Without a choice it is the end of the game.
  - **S4** Given the graph, then a table below it has the numbers of both sides and the lead at 5, 10, 15 minutes and so on, and at the end.
  - **S5** Given another game is opened, then value and side are as they were chosen, until the app is closed.
- **Depends on:** GAME-001, ACC-014

### GAME-006 Load the minutes of one game
- **Status:** approved · **Priority:** Later · **Since:** —
- **Requirement:** WHEN the player asks for the minutes of a game that does not have them stored, THE SYSTEM SHALL fetch them from Riot with one request.
- **Rationale:** They cost a request of their own for each game, and only those of this season are loaded by themselves (ACC-014). The boss, 2026-12-28: "ideally as few requests as possible".
- **Scenarios:**
  - **S1** Given such a game, when "Over time" is chosen, then nothing is asked yet: a line says that it takes one request, with a button.
  - **S2** Given the button is pressed, then the graph is there as soon as Riot has answered, and the next time without a request.
  - **S3** Given no Riot key, then there is no button, and the line says that it needs one.
  - **S4** Given Riot has the minutes of this game no longer, then the line says so and there is no button, also after a restart.
  - **S5** Given Riot does not answer, then the line says so, and the button is there again.

## Out of scope

- Arena games, items, runes and summoner spells, pings by kind.
- Curves of single players. Marks on the graph only for the moments that decided the game (GAME-010, CR-0119).
- "Analyse this match with AI": comes with the AI section.
