# Delta of CR-0110

## MODIFIED

### CNTR-019 Lane counters
- **Status:** approved · **Priority:** MVP · **Since:** CR-0063
- **Requirement:** WHERE an enemy is chosen, THE SYSTEM SHALL offer on SCR-counter a tab "Lane" with the lead at 15 minutes in gold, minions and experience of every champion of the role against this enemy.
- **Rationale:** A win rate says who wins the game, not who wins the lane.
- **Scenarios:**
  - **S1** Given an enemy, then each row has the champion, the lead in gold, minions and experience, and the number of public games, the highest lead in gold first, and every column sorts. Champions of my pool are marked, and a tick right behind the title, which says how many they are and is filled while it is on, shows only these.
  - **S2** Given 58 own games of a pair, then the own average weighs as much as the public one, with fewer games less, and the row names both.
  - **S3** Given fewer than 200 games of a pair, then the row says "few games" and stands after all others; the lead is pulled to 0 the more, the fewer games there are.
  - **S4** Given the numbers of the enemy are not there yet, when the tab is opened, then they are loaded by the rules of ADR-0003, and the page says so meanwhile.
  - **S5** Given the source does not answer, or its page has another form, then the tab says so and shows own games alone.
  - **S6** Given the page, then the source is named with a link to the exact page, with elo and patch.
  - **S7** Given the enemy's page does not name a champion, then the champion's own page counts, but only when it was loaded in the last 42 days.
- **Depends on:** CNTR-005, CNTR-012, CNTR-016
