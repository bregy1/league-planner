# Delta — CR-0006

## MODIFIED

### STAT-011 Most played champions
- **Status:** approved · **Priority:** MVP · **Since:** CR-0003
- **Requirement:** THE SYSTEM SHALL list the seven most played champions on SCR-overview, and all played champions when the player asks for them, with games, win rate, KDA and gold difference at 15 minutes.
- **Rationale:** J-01 and mockup. Boss, 2026-12-28: "I like to be able to expand it, so to see all in the end".
- **Scenarios:**
  - **S1** Given games on nine champions, then the seven with the most games are listed, the most played first.
  - **S2** Given this list, when "Open statistics" (`stat.mostPlayed.open`) is chosen, then SCR-statistics opens, grouped by champion.
  - **S3** Given games on nine champions, when "Show all 9" (`stat.mostPlayed.all`) is chosen, then all nine are listed in the same order, and "Show fewer" (`stat.mostPlayed.fewer`) leads back to seven.
  - **S4** Given games on seven champions or fewer, then all are listed and there is nothing to expand.
