# Delta — CR-0008

## ADDED

### STAT-023 Statistics for one own champion
- **Status:** approved · **Priority:** MVP · **Since:** CR-0008
- **Requirement:** WHEN the player chooses one of their champions on SCR-statistics, THE SYSTEM SHALL count only the games on this champion for all numbers of the page.
- **Rationale:** Boss, 2026-12-28: the win rate per opponent, mapped to a specific champion. "All champions" stays, and is what the page starts with.
- **Scenarios:**
  - **S1** Given 4–1 against Zed with Ahri and 0–3 against Zed with Jinx, when "Ahri" is chosen and the table is grouped by opponent, then Zed shows 5 games and 80.0%; with "All champions" 8 games and 50.0%. The matchups follow in the same way.
  - **S2** Given games on three champions, then the choice offers "All champions" and these three with their number of games, the most played first; with another period, queue or role it offers those of the remaining games.
  - **S3** Given "Ahri" is chosen, when the player opens another page and comes back, then it is still chosen; the other pages do not count it.
  - **S4** Given "Ahri" is chosen, when a filter leaves no game on Ahri, then `stat.empty.filtered` says so, and `stat.empty.showAll` leads back to all games on all champions.
  - **S5** Given "Ahri" is chosen, when "Open statistics" is chosen on SCR-overview, then all champions are shown.
- **Depends on:** STAT-007, STAT-012, STAT-017
