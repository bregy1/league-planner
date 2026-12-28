# Delta — CR-0010

## ADDED

### CNTR-013 Only the public numbers
- **Status:** approved · **Priority:** MVP · **Since:** CR-0010
- **Requirement:** WHILE "Include my results" is not ticked, THE SYSTEM SHALL calculate the win rate in a matchup on SCR-counter and SCR-matchups from the public numbers alone: 50%, plus the general strength of the own champion, minus that of the opponent, plus the merged matchup (CNTR-003).
- **Rationale:** Boss, 2026-12-28: to switch between "official counters" and "myself playing", because few own games may mislead.
- **Scenarios:**
  - **S1** Given Ahri with 51.0% and Zed with 51.2% in general, and a merged matchup of +2.4, then Ahri into Zed is 52.2%, whatever the player's own games say.
  - **S2** Given it is not ticked, then the order of both lists, the three at the top, the groups hard, even and easy, and the hardest and easiest opponent follow these numbers, and the page names them as public.
  - **S3** Given it is not ticked, then own record, gold, mark and note are still shown, and the parts of the chosen row say that the own games do not count.
  - **S4** Given the first visit, then it is ticked; the choice counts for both pages and stays while the app is open.
- **Depends on:** CNTR-003, CNTR-004

## MODIFIED

### CNTR-007 All opponents of one champion
- **Status:** approved · **Priority:** MVP · **Since:** CR-0009
- **Requirement:** THE SYSTEM SHALL list on SCR-matchups all lane opponents of the chosen own champion, the hardest first, in the groups hard, even and easy, with the win rate to expect, matchup, own record, gold difference at 15 minutes, own mark and note.
- **Rationale:** Boss: counters merged from several sources, with own ones.
- **Scenarios:**
  - **S1** Given parts that add up to −0.7 or less without the estimate, then the opponent is hard; from +0.7 on it is easy; between them even.
  - **S2** Given the page, then the hardest, the easiest and the most met opponent stand at the top.
  - **S3** Given the choice of the own champion, then a search offers the pool with main role and games, the most played first; opened for the first time, the page shows the most played one.
  - **S4** Given an opponent met in own games but missing in the sources, then it is listed too.
  - **S5** Given the search for the own champion, when it is opened, then the whole pool is listed; with every letter typed only the names that contain the text remain, still the most played first.
- **Depends on:** CNTR-004

### CNTR-008 Every part is visible
- **Status:** approved · **Priority:** MVP · **Since:** CR-0009
- **Requirement:** WHEN a row on SCR-counter or SCR-matchups is chosen, THE SYSTEM SHALL show the parts of its win rate to expect, the value and number of games of each source, and which of these come from the player and which from the public numbers. In these two lists a click on a champion chooses its row and does not open its page.
- **Rationale:** `direction.md`, rule 5: no total nobody can explain.
- **Scenarios:**
  - **S1** Given a row, then the average, the own strength on the champion, the opponent in general, the matchup and the own games add up to the total, each rounded to one decimal. The first two and the own games stand under `counter.from.mine`, the others under `counter.from.public`.
  - **S2** Given numbers of an earlier patch or of only one source, then this is said there.
  - **S3** Given the list, then both sources are named with a link and the time they were loaded.
  - **S4** Given 13 own games of today in the matchup, then the page says that they count for 12%; given fewer than 10, it adds that so few say little.
  - **S5** Given 9 wins in 13 own games, then the list shows "69% of 13".

### POOL-005 Own rating
- **Status:** approved · **Priority:** MVP · **Since:** CR-0007
- **Requirement:** WHEN the player rates a champion from 1 to 5, THE SYSTEM SHALL keep the rating and show it in the colour of own entries, with what each step means: how the player plays this champion compared with their own average, from "clearly worse" (1) over "about the same" (3) to "clearly better" (5). It never changes the estimate (A-05).
- **Rationale:** J-03 step 2. The player knows things the results do not show, and both stay visible side by side.
- **Scenarios:**
  - **S1** Given no rating, when 4 is chosen, then 4 of 5 are filled, also after a restart.
  - **S2** Given a rating of 4, when 4 is chosen again, then there is no rating.
  - **S3** Given only the keyboard, then every rating can be set and removed, and a screen reader says "4 of 5" and its meaning.
  - **S4** Given the list, then a line above it says what 1, 3 and 5 mean; pointing at a step says its meaning, with the limits of POOL-006.

### POOL-007 Learning plan
- **Status:** approved · **Priority:** MVP · **Since:** CR-0007
- **Requirement:** THE SYSTEM SHALL keep a list of champions to learn, each with a goal from 1 to 200 games and a note of up to 200 characters, and show the games, the record and the last 10 results since the champion was added.
- **Rationale:** J-03 steps 4 and 5.
- **Scenarios:**
  - **S1** Given the dialog "Add champion", when a name is typed, then matching champions of the game can be chosen, also ones never played; a champion already in the plan cannot be added twice.
  - **S2** Given a goal of 20 games and 9 games since it was added, 4 of them won, then "9 of 20" and "4–5" are shown; earlier games do not count.
  - **S3** Given the goal is reached, then the row says so and offers to take the champion into the pool.
  - **S4** Given a champion in the plan, then goal and note can be changed and it can be removed; its games are never touched.
  - **S5** Given a goal of 0 or 201, or a longer note, then it is not saved and the field says what is allowed.
  - **S6** Given an empty plan, then a sentence says what it is for.
  - **S7** Given the dialog "Add champion", when a role is chosen, then all champions played there (A-65) are listed, the most played by everybody first; typing narrows this list, and "All roles" ends it.
  - **S8** Given the list with the general strength was never loaded, then there is no choice of a role, and the search works as in S1.

## REMOVED

### CNTR-011 What should I ban?
- **Reason:** In solo and flex the boss bans before anyone has picked. Bans come back in the picking section for the team (DRAFT).
