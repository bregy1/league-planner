# Delta — CR-0016

## MODIFIED

### STAT-015 Open the page of a champion
- **Status:** approved · **Priority:** MVP · **Since:** CR-0004
- **Requirement:** WHEN the player activates one of their own champions in a table, THE SYSTEM SHALL open SCR-champion for it in place, with a way back to where the player came from.
- **Rationale:** Boss, 2026-12-28: graphs only per champion, when looking at its details.
- **Scenarios:**
  - **S1** Given SCR-overview, when a champion is activated under "Most played" or as own champion in the recent games, then its page opens.
  - **S2** Given SCR-statistics grouped by champion, when a champion is activated, then its page opens.
  - **S3** Given the page of a champion, then the sidebar still marks the page it was opened from and gets no entry of its own, and "Back" leads there as it was left.
  - **S4** Given only the keyboard, then every own champion in these tables can be reached and opened.

### CNTR-005 What do I play into this pick?
- **Status:** approved · **Priority:** MVP · **Since:** CR-0009
- **Requirement:** WHEN the player chooses an enemy champion on SCR-counter, THE SYSTEM SHALL list the champions of the pool with the chosen main role, the highest win rate to expect first, with the matchup, the own record in it, how well the player plays the champion, the own mark and the note.
- **Rationale:** J-04, "a pick within ten seconds that fits the player".
- **Scenarios:**
  - **S1** Given the role mid and "Zed", then all mid champions of the pool are listed and the three best also stand at the top.
  - **S2** Given two champions less than 2 points apart, then the page calls it a tie; the three at the top are compared with the best one.
  - **S3** Given no champion of the pool in this role, then `counter.nobody` leads to the champion pool.
  - **S4** Given the first visit, then the role is the one the player plays most; the role stays chosen while the app is open, the enemy is asked for each time (CNTR-006.S3).
- **Depends on:** CNTR-004

### CNTR-006 Choose the enemy quickly
- **Status:** approved · **Priority:** MVP · **Since:** CR-0009
- **Requirement:** THE SYSTEM SHALL offer a search over all champions and the nine lane opponents met most in the chosen role as pictures, and show answers only once one is chosen.
- **Rationale:** Champion select leaves little time. The boss, 2026-12-28: "it is empty per default and lets select a champion".
- **Scenarios:**
  - **S1** Given the search, when "ze" is typed and Enter pressed, then the first champion offered is chosen.
  - **S2** Given only the keyboard, then every step works, and a screen reader says the names of the pictures.
  - **S3** Given the page is opened from the sidebar, then no enemy is chosen, and only the role, the search and the pictures are there.
  - **S4** Given an enemy is chosen, then its picture and name lead the page, and "Choose another enemy" goes back to the choice.

### CNTR-008 Every part is visible
- **Status:** approved · **Priority:** MVP · **Since:** CR-0009
- **Requirement:** WHEN a row on SCR-counter is chosen, THE SYSTEM SHALL show the parts of its win rate to expect, the value and number of games of each source, and which of these come from the player and which from the public numbers. A click on a champion in this list chooses its row and does not open its page.
- **Rationale:** `direction.md`, rule 5: no total nobody can explain.
- **Scenarios:**
  - **S1** Given a row, then the average, the own strength on the champion, the opponent in general, the matchup and the own games add up to the total, each rounded to one decimal. The first two and the own games stand under `counter.from.mine`, the others under `counter.from.public`.
  - **S2** Given numbers of an earlier patch or of only one source, then this is said there.
  - **S3** Given the list, then both sources are named with a link and the time they were loaded.
  - **S4** Given 13 own games of today in the matchup, then the page says that they count for 12%; given fewer than 10, it adds that so few say little.
  - **S5** Given 9 wins in 13 own games, then the list shows "69% of 13".

### CNTR-009 Own mark
- **Status:** approved · **Priority:** MVP · **Since:** CR-0009
- **Requirement:** WHEN the player marks a matchup as hard or easy, THE SYSTEM SHALL keep the mark and show it in the colour of own entries on SCR-counter; it never changes a number.
- **Rationale:** As with the own rating (POOL-005): both opinions stay visible side by side.
- **Scenarios:**
  - **S1** Given the mark "Hard" for Ahri into Zed on SCR-counter, then it is there again whenever Zed is chosen, also after a restart.
  - **S2** Given a mark, when it is chosen again, then there is none.

### CNTR-013 Only the public numbers
- **Status:** approved · **Priority:** MVP · **Since:** CR-0010
- **Requirement:** WHILE "Include my results" is not ticked, THE SYSTEM SHALL calculate the win rate in a matchup on SCR-counter from the public numbers alone: 50%, plus the general strength of the own champion, minus that of the opponent, plus the merged matchup (CNTR-003).
- **Rationale:** Boss, 2026-12-28: to switch between "official counters" and "myself playing", because few own games may mislead.
- **Scenarios:**
  - **S1** Given Ahri with 51.0% and Zed with 51.2% in general, and a merged matchup of +2.4, then Ahri into Zed is 52.2%, whatever the player's own games say.
  - **S2** Given it is not ticked, then the order of the list and the three at the top follow these numbers, and the page names them as public.
  - **S3** Given it is not ticked, then own record, gold, mark and note are still shown, and the parts of the chosen row say that the own games do not count.
  - **S4** Given the first visit, then it is ticked; the choice stays while the app is open.
- **Depends on:** CNTR-003, CNTR-004

## ADDED

### STAT-024 Highest rank
- **Status:** approved · **Priority:** MVP · **Since:** CR-0016
- **Requirement:** THE SYSTEM SHALL show the highest solo queue rank of the chosen accounts at the top of SCR-overview.
- **Rationale:** The boss, 2026-12-28: "I like the highest rank to be displayed, it just looks good".
- **Scenarios:**
  - **S1** Given accounts in Gold II and Emerald IV, both chosen, then "Emerald IV" stands there with its points, the name of the account and a crest in the colour of the tier.
  - **S2** Given two accounts in the same tier and division, then the one with more points counts; from Master on only the points count within a tier.
  - **S3** Given no chosen account with a rank, then nothing is shown in its place.

### SET-012 Where am I?
- **Status:** approved · **Priority:** MVP · **Since:** CR-0016
- **Requirement:** THE SYSTEM SHALL show at the top of every page the symbol, the name and the colour it has in the sidebar.
- **Rationale:** The boss, 2026-12-28: "All the pages look super similar and it is hard to determine where we are".
- **Scenarios:**
  - **S1** Given the champion pool and then the counter pick, then the head of the page has another symbol, another name and another colour, the same as the marked entry of the sidebar.
  - **S2** Given a page inside another one, such as a champion opened from the pool, then the head says "Champion pool › Ahri", and its first part leads back.
  - **S3** Given somebody who does not see colours, then symbol and name say the same.

## REMOVED

### CNTR-007 All opponents of one champion
- **Reason:** the boss, 2026-12-28: "i think we dont need matchups at all". What counts is what to pick against somebody (CNTR-005). Whom a champion wins and loses against in own games stays on its page (STAT-017).
