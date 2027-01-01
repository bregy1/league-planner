# Delta of CR-0099

## MODIFIED

### GAME-002 Both teams in a table
- **Status:** approved · **Priority:** Later · **Since:** —
- **Requirement:** THE SYSTEM SHALL list all ten players of the game on SCR-game with role, champion, name, score, kill participation, gold, minions and monsters, damage to champions, damage per gold, damage to turrets, damage taken and vision score.
- **Rationale:** The boss, 2026-12-31: both teams with champions, players, score, gold, damage and the rest of the values. 2027-01-02: "always mark the highest number for a column, so the max is seen fast".
- **Scenarios:**
  - **S1** Given a game, then my team stands first, each team in the order of the lanes, the two teams differ in colour and in words, and my own line is marked.
  - **S2** Given a click on a heading, then all ten are sorted by it in one list (SET-013), and the third click brings both teams back.
  - **S3** Given a game whose stored copy has no names, as one from the shared database, then the champions stand alone.
  - **S4** Given a number that is not in the stored copy, then "–" stands there and never 0.
  - **S5** Given the table in any order, then the highest number of each column among all ten is marked, every one of them when several show the same, and in the score it is the kills.
  - **S6** Given a column in which nobody has more than 0, then nothing is marked in it.

### GAME-003 One value for all ten as bars
- **Status:** approved · **Priority:** Later · **Since:** —
- **Requirement:** WHEN a value of the table below is chosen on SCR-game, THE SYSTEM SHALL show it as one bar for each of the ten players.
- **Rationale:** The boss, 2026-12-30: "a big graph, with selectable sections", and "very rarely makes sense to select multiple infos", so one value at a time. 2027-01-02: "per default only enable myself and enemy lane opponent", and no jumping.
- **Scenarios:**
  - **S1** Given the list of values, then each has my place among the ten beside it, where 1 is the highest number.
  - **S2** Given a value that can be added up, then the sums of both whole teams stand above the bars, whoever is shown, and it can be shown in total, per minute or as the share of the team.
  - **S3** Given "By lane", then the two opponents of each lane stand together with the difference from the view of my team; given a game without lanes, such as ARAM, then this order is not offered.
  - **S4** Given a player is clicked, then their bar is hidden or shown, the scale goes by those who are shown, and every line stays in its place; one button shows all ten, or only my lane again when all are shown.
  - **S5** Given another game is opened, then value, form and order are as they were chosen, until the app is closed.
  - **S6** Given a value that the stored copy does not have for any player, then it cannot be chosen, and a line says that the shared copy of this game has fewer numbers.
  - **S7** Given a game is opened, then only I and my lane opponent have a bar; given a game without lanes, then all ten have one.
  - **S8** Given "By size", then the order is that of all ten, whoever is shown.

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
