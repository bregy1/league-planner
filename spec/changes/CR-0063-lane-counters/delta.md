# Delta of CR-0063

## ADDED

### CNTR-019 Lane counters
- **Status:** approved · **Priority:** MVP · **Since:** CR-0063
- **Requirement:** WHERE an enemy is chosen, THE SYSTEM SHALL offer on SCR-counter a tab "Lane" with the lead at 15 minutes in gold, minions and experience of every champion of the role against this enemy.
- **Rationale:** A win rate says who wins the game, not who wins the lane.
- **Scenarios:**
  - **S1** Given an enemy, then each row has the champion, the lead in gold, minions and experience, and the number of public games, the highest lead in gold first, and every column sorts. Champions of my pool are marked, and a tick shows only these.
  - **S2** Given 58 own games of a pair, then the own average weighs as much as the public one, with fewer games less, and the row names both.
  - **S3** Given fewer than 200 games of a pair, then the row says "few games" and stands after all others; the lead is pulled to 0 the more, the fewer games there are.
  - **S4** Given the numbers of the enemy are not there yet, when the tab is opened, then they are loaded by the rules of ADR-0003, and the page says so meanwhile.
  - **S5** Given the source does not answer, or its page has another form, then the tab says so and shows own games alone.
  - **S6** Given the page, then the source is named with a link to the exact page, with elo and patch.
  - **S7** Given the enemy's page does not name a champion, then the champion's own page counts, but only when it was loaded in the last 42 days.
- **Depends on:** CNTR-005, CNTR-012, CNTR-016

## MODIFIED

### SET-005 State of the sources
- **Status:** approved · **Priority:** MVP · **Since:** CR-0001
- **Requirement:** THE SYSTEM SHALL show on every page the game patch, the number of stored matches, and for each source in use its state and the time of its last successful answer.
- **Rationale:** The player must know how fresh the numbers are (design rule 7).
- **Scenarios:**
  - **S1** Given a successful update five minutes ago, when any page is open, then the status bar shows Riot as working with "5 min ago".
  - **S2** Given a source whose last request failed, when the status bar is shown, then it names the source as failing in text, not only by colour, and the reason and time can be read there.
  - **S3** Given a source that was never asked, then the status bar shows `source.never` instead of a time.
  - **S4** Given a window up to 1700 px wide, then a source without a problem has its mark and its name there, its state and time on hover, for screen readers and in the settings, so that the bar is one line high at 1366 px with all sources.

## REMOVED

None.
