# Matchups and counters (`CNTR`)

What do I play into this pick, and which opponents are hard for my champions?

- **Journeys:** J-04 · **Screens:** SCR-counter · **NFRs:** NFR-PERF-001, NFR-OFFL-001, NFR-PRIV-001, NFR-ACC-001, NFR-INTL-001 · **Mockup:** `../design/mockups/counters.html`

All values are win rate points: 25 points equal 1.0 in log-odds (ADR-0005). **General strength** of a champion: its win rate in this role over everybody, as points above or below 50%, from OP.GG; unknown counts as 0. A **lane opponent** of a role is a champion that makes up 0.5% or more of the public games in this role, or that the player met there. "Champion of the pool" means one with the status Main, Playing or Learning (POOL-004).

## Requirements

### CNTR-001 Load the public numbers
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0009
- **Requirement:** THE SYSTEM SHALL load for each champion of the pool in its main role, and afterwards for each champion the own team plays often (A-77) in the role of its player, the games and wins against every lane opponent from OP.GG and Lolalytics, one request at a time and in the background.
- **Rationale:** ADR-0003: two sources, only the player's pool and the own team, politely.
- **Scenarios:**
  - **S1** Given 12 champions in the pool, then besides one list with the general strength of all champions only these 12 are asked for, never two requests at once, with a pause between them, and the pages stay usable meanwhile and say "4 of 12 loaded".
  - **S2** Given a parked champion, when it is set to Playing, then its numbers are loaded without a restart.
  - **S3** Given a champion in the learning plan without a game, then the role it is played in most by others counts as its main role.
  - **S4** Given a request, then it holds the champion, the role and the name of the program, and nothing about the player.
  - **S5** Given an own team, then the champions of the team mates follow after the own ones, at the same pace; champions of the enemy are not asked for.
- **Depends on:** POOL-004, NFR-PRIV-001

### CNTR-002 Load seldom
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0009
- **Requirement:** THE SYSTEM SHALL load the numbers of a champion again only when they are older than 3 days or from an earlier patch, and never twice within 24 hours from the same source.
- **Rationale:** ADR-0003, rules for scraping. The numbers grow during a patch, so once is not enough.
- **Scenarios:**
  - **S1** Given numbers from yesterday, when the app starts, then nothing is asked.
  - **S2** Given a new patch, then the numbers of the earlier one stay in use until the new one has half as many games for this champion, at most 14 days.
  - **S3** Given a source that refuses with "blocked" or "too many requests", then it is left alone for 24 hours.

### CNTR-003 Merged matchup
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0009
- **Requirement:** THE SYSTEM SHALL calculate per source how far the win rate is from the one expected from the general strength of both champions, average the sources by games (Lolalytics gives this value itself), and multiply by `n / (n + 1000)`, where `n` is the number of games of the larger source.
- **Rationale:** ADR-0005. Both sources count mostly the same matches (checked on 2026-12-28), so their games are not added up.
- **Scenarios:**
  - **S1** Given 52% and 51% general strength, and 54% in 2,000 games and 56% in 800, then the merged matchup is +2.4.
  - **S2** Given only the first source, then it is +2.0.
  - **S3** Given 70% in 50 games of one source, then it is +1.0.
  - **S4** Given an opponent without a known general strength at OP.GG, then only the value of Lolalytics counts.

### CNTR-004 Win rate to expect in a matchup
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0009
- **Requirement:** THE SYSTEM SHALL calculate the win rate to expect as the sum of the estimate for the own champion (POOL-002), the general strength of the opponent, the merged matchup, and the player's own games in it, which count as `(own win rate − sum of the others) × n / (n + 100)`.
- **Rationale:** ADR-0005. Own results count, but a handful of games does not turn the picture round.
- **Scenarios:**
  - **S1** Given an estimate of 53.3%, an opponent with 51.2% in general, a merged matchup of +2.4 and 9–4 in own games, then the parts are −1.2, +2.4 and +1.7 and the result is 56.2%.
  - **S2** Given the same without an own game, then the result is 54.5%.
  - **S3** Given no public number for the pair, then the result is made of the other parts, and the row says `counter.noPublic` in place of the matchup, also if the general strength of the opponent is known.
  - **S4** Given own games, then those in the main role of the own champion count, weighted by age as in POOL-002; the record is shown as it was played.
- **Depends on:** CNTR-003, POOL-002

### CNTR-005 What do I play into this pick?
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0009
- **Requirement:** WHEN the player chooses an enemy champion on SCR-counter, THE SYSTEM SHALL list the champions of the pool with the chosen main role, the highest win rate to expect first, with the matchup, the own record in it, how well the player plays the champion, the own mark and the note.
- **Rationale:** J-04, "a pick within ten seconds that fits the player".
- **Scenarios:**
  - **S1** Given the role mid and "Zed", then all mid champions of the pool are listed and the three best also stand at the top.
  - **S2** Given two champions less than 2 points apart, then the page calls it a tie; the three at the top are compared with the best one.
  - **S3** Given no champion of the pool in this role, then `counter.nobody` leads to the champion pool.
  - **S4** Given the first visit, then the role is the one the player plays most; the role stays chosen while the app is open, the enemy is asked for each time (CNTR-006.S3).
- **Depends on:** CNTR-004

### CNTR-006 Choose the enemy quickly
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0009
- **Requirement:** THE SYSTEM SHALL offer a search over all champions and the nine lane opponents met most in the chosen role as pictures, and show answers only once one is chosen.
- **Rationale:** Champion select leaves little time. The boss, 2026-12-28: "it is empty per default and lets select a champion".
- **Scenarios:**
  - **S1** Given the search, when "ze" is typed and Enter pressed, then the first champion offered is chosen.
  - **S2** Given only the keyboard, then every step works, and a screen reader says the names of the pictures.
  - **S3** Given the page is opened from the sidebar, then no enemy is chosen, and only the role, the search and the pictures are there.
  - **S4** Given an enemy is chosen, then its picture and name lead the page, and "Choose another enemy" goes back to the choice.

### CNTR-007 All opponents of one champion
- **Status:** deprecated · **Priority:** MVP · **Since:** CR-0009
- **Removed:** CR-0016 — the boss, 2026-12-28: "i think we dont need matchups at all". What counts is what to pick against somebody (CNTR-005). Whom a champion wins and loses against in own games stays on its page (STAT-017).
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
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0009
- **Requirement:** WHEN a row on SCR-counter is chosen, THE SYSTEM SHALL show the parts of its win rate to expect, the value and number of games of each source, and which of these come from the player and which from the public numbers. A click on a champion in this list chooses its row and does not open its page.
- **Rationale:** `direction.md`, rule 5: no total nobody can explain.
- **Scenarios:**
  - **S1** Given a row, then the average, the own strength on the champion, the opponent in general, the matchup and the own games add up to the total, each rounded to one decimal. The first two and the own games stand under `counter.from.mine`, the others under `counter.from.public`.
  - **S2** Given numbers of an earlier patch or of only one source, then this is said there.
  - **S3** Given the list, then both sources are named with a link and the time they were loaded.
  - **S4** Given 13 own games of today in the matchup, then the page says that they count for 12%; given fewer than 10, it adds that so few say little.
  - **S5** Given 9 wins in 13 own games, then the list shows "69% of 13".

### CNTR-009 Own mark
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0009
- **Requirement:** WHEN the player marks a matchup as hard or easy, THE SYSTEM SHALL keep the mark and show it in the colour of own entries on SCR-counter; it never changes a number.
- **Rationale:** As with the own rating (POOL-005): both opinions stay visible side by side.
- **Scenarios:**
  - **S1** Given the mark "Hard" for Ahri into Zed on SCR-counter, then it is there again whenever Zed is chosen, also after a restart.
  - **S2** Given a mark, when it is chosen again, then there is none.

### CNTR-010 Own note
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0009
- **Requirement:** THE SYSTEM SHALL keep one note of up to 500 characters per matchup and store it without a button.
- **Rationale:** J-04 step 3: the note stands where the decision is made.
- **Scenarios:**
  - **S1** Given a typed note, when another row or page is opened or the app is closed, then the note is kept.
  - **S2** Given a note that could not be stored, then every page says so, with "Try again", and the text stays in the field.
  - **S3** Given a typed note, when "Hard" is clicked right after it, then both the note and the mark are kept.
  - **S4** Given a long note, then the list shows its beginning and the chosen row all of it.

### CNTR-011 What should I ban?
- **Status:** deprecated · **Priority:** MVP · **Since:** CR-0009
- **Removed:** CR-0010 — In solo and flex the boss bans before anyone has picked. Bans come back in the picking section for the team (DRAFT).
- **Requirement:** THE SYSTEM SHALL list on SCR-bans the lane opponents of the chosen role by their cost: how many points they take from the player's champions, averaged by the games of the last 90 days with each, times how often they are met in this role.
- **Rationale:** ADR-0005, formula 5. A hard champion nobody plays is not worth a ban.
- **Scenarios:**
  - **S1** Given −3.1 points and met in 7.5% of the games, then the cost is 2.3 wins in 1,000 games.
  - **S2** Given 100 games with one champion at −3 and 50 with another at +1, then the points are −1.7.
  - **S3** Given 12 meetings in 140 own games and 5% in the public numbers, then it counts as met in 7.1%: the public share weighs as much as 100 games.
  - **S4** Given a champion that is not hard for the pool, then its cost is 0.
  - **S5** Given own champions without a game in the last 90 days only, then each of them weighs the same.
  - **S6** Given the list, then the value for each of the four most played own champions stands beside it, and the first 12 are shown until "Show all" is chosen.
- **Depends on:** CNTR-004

### CNTR-012 A source is missing
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0009
- **Requirement:** IF a source does not answer or its answer cannot be read, THEN THE SYSTEM SHALL calculate with the other source and the stored numbers, and name on the page what is missing.
- **Rationale:** `architecture.md`, risks: Lolalytics may change its page at any time.
- **Scenarios:**
  - **S1** Given Lolalytics fails and OP.GG works, then all pages show values and say "OP.GG only"; the status bar shows the state of both.
  - **S2** Given no connection, then the stored numbers are shown with their age.
  - **S3** Given no public number was ever loaded, then the pages work with the own games, marks and notes.
  - **S4** Given an answer with impossible values (more wins than games, an unknown champion), then these are left out and the stored ones stay.
- **Depends on:** NFR-OFFL-001

### CNTR-013 Only the public numbers
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0010
- **Requirement:** WHILE "Include my results" is not ticked, THE SYSTEM SHALL calculate the win rate in a matchup on SCR-counter from the public numbers alone: 50%, plus the general strength of the own champion, minus that of the opponent, plus the merged matchup (CNTR-003).
- **Rationale:** Boss, 2026-12-28: to switch between "official counters" and "myself playing", because few own games may mislead.
- **Scenarios:**
  - **S1** Given Ahri with 51.0% and Zed with 51.2% in general, and a merged matchup of +2.4, then Ahri into Zed is 52.2%, whatever the player's own games say.
  - **S2** Given it is not ticked, then the order of the list and the three at the top follow these numbers, and the page names them as public.
  - **S3** Given it is not ticked, then own record, gold, mark and note are still shown, and the parts of the chosen row say that the own games do not count.
  - **S4** Given the first visit, then it is ticked; the choice stays while the app is open.
- **Depends on:** CNTR-003, CNTR-004

## Out of scope

- Enemies in other lanes and synergies with own team mates: come with the draft (`DRAFT`, v2).
- Numbers for single ranks or servers (A-60).
- Items, runes and tips from the sources.
