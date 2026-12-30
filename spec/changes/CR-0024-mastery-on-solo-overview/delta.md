# Delta CR-0024

## ADDED

### STAT-025 The score beside every KDA
- **Status:** approved · **Priority:** MVP · **Since:** CR-0024
- **Requirement:** THE SYSTEM SHALL show kills, deaths and assists wherever it shows a KDA: of one game as they were, of several games as the average of a game with one decimal.
- **Rationale:** The boss, 2026-12-30: "So whenever you show KDA, I also like to see the actual score!!"
- **Scenarios:**
  - **S1** Given two games with 6/1/7 and 0/5/3, then the KDA 2.67 stands beside "3.0 / 3.0 / 5.0" in the key numbers of SCR-overview and SCR-champion.
  - **S2** Given the same two games on one champion, then its rows in "Most played" and in the breakdown show the same, and sorting by KDA still goes by the KDA.
  - **S3** Given one game in a list of games, then its score and its KDA stand beside each other.

## MODIFIED

### STAT-011 Most played champions
- **Status:** approved · **Priority:** MVP · **Since:** CR-0003
- **Requirement:** THE SYSTEM SHALL list the seven most played champions on SCR-overview, and all played champions when the player asks for them, with games, win rate, KDA, gold difference at 15 minutes and mastery points.
- **Rationale:** J-01 and mockup. Boss, 2026-12-28: "I like to be able to expand it, so to see all in the end"; 2026-12-30: "please add the mastery points for a champion in total".
- **Scenarios:**
  - **S1** Given games on nine champions, then the seven with the most games are listed, the most played first.
  - **S2** Given this list, when "Open statistics" (`stat.mostPlayed.open`) is chosen, then SCR-statistics opens, grouped by champion.
  - **S3** Given games on nine champions, when "Show all 9" (`stat.mostPlayed.all`) is chosen, then all nine are listed in the same order, and "Show fewer" (`stat.mostPlayed.fewer`) leads back to seven.
  - **S4** Given games on seven champions or fewer, then all are listed and there is nothing to expand.
  - **S5** Given 300,000 points on account A and 12,400 on account B, both ticked, then the champion shows "312k", whatever the filters of the page are; without account B it shows "300k", and a champion without points "–".
  - **S6** Given a click on "Mastery", then the champion with the most points is first, and those without points are last.
