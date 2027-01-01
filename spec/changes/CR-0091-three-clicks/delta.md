# Delta of CR-0091

## ADDED

None.

## MODIFIED

### SET-013 Tables
- **Status:** approved · **Priority:** MVP · **Since:** CR-0018
- **Requirement:** THE SYSTEM SHALL let every table be sorted by each of its columns, and keep a long table at a fixed height in which it scrolls under its headings.
- **Rationale:** The boss, 2026-12-29: "when expanding tables, they should scroll and not expand all the way … all tables should be sortable, like each column".
- **Scenarios:**
  - **S1** Given any table, then it stands in the order that its page describes. The first click on a heading sorts by it, the second the other way round, and the third takes the sorting away: the order of the page is back. A click on another heading begins with its first direction.
  - **S2** Given a value that is missing, then its row stands last in both directions.
  - **S3** Given a table with more than about 15 rows, then the table scrolls inside, its headings stay visible, and what stands below it on the page can still be reached.
  - **S4** Given "Show all" at a table, then the rest is reached by scrolling inside it.
  - **S5** Given only the keyboard, then every table can be sorted and scrolled, and the sorted column and its direction can be told without colour.
  - **S6** Given the order of the page is that of one column, then the heading of this column says so from the start, and the first click on it turns the order round.
- **Not for:** the players on SCR-teams, who stand on cards (CR-0020); the table of a whole team there is sorted like any other. The table "Strengths and weaknesses" on SCR-strengths: its groups and their order are what makes it readable, and "Work on this first" above it already names the largest (A-323).

### POOL-001 All my champions on one page
- **Status:** approved · **Priority:** MVP · **Since:** CR-0007
- **Requirement:** THE SYSTEM SHALL list on SCR-pool every champion with a counted game of the ticked accounts and every one the player added, in the groups Main, Playing and Parked, with main role, games, win rate, estimate, difference to the average, likely range, last played, mastery, own rating and status. A champion in the learning plan is listed there instead.
- **Rationale:** J-03. All stored games count, not only the season, because the estimate weighs them by age.
- **Scenarios:**
  - **S1** Given 5 wins in 9 games with Ahri on account A and 1 win in 1 game on account B, both ticked, then her row shows 10 games and 60.0%; with only A ticked it shows 9 games and 55.6%.
  - **S2** Given 6 games mid and 4 top with a champion, then its main role is mid.
  - **S3** Given champions in the group Parked, then only their number is shown until "Show" is chosen.
  - **S4** Given the filter "Jungle", then only champions with the main role jungle are listed; period and queue chosen on other pages do not count here.
  - **S5** Given the rows, when a column header is activated, then the rows are sorted by it inside each group, once more turns the order round, and the third time the order of the start is back (SET-013). At the start the most played stand first. A champion without a value stands last either way.
  - **S6** Given a champion on this page with a game, when it is activated, then SCR-champion opens for it with all games and all roles.
  - **S7** Given no ticked account or no game, then the page says so as SCR-overview does; the learning plan stays.

## REMOVED

None.
