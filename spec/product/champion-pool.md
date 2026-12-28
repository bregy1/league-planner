# Champion pool (`POOL`)

Which champions can I really play, where are the gaps, and what do I learn next?

- **Journeys:** J-03 · **Screens:** SCR-pool · **NFRs:** NFR-PERF-001, NFR-OFFL-001, NFR-ACC-001, NFR-INTL-001 · **Mockup:** `../design/mockups/champion-pool.html`

## Requirements

### POOL-001 All my champions on one page
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0007
- **Requirement:** THE SYSTEM SHALL list on SCR-pool every champion with a counted game of the ticked accounts, in the groups Main, Playing and Parked, with main role, games, win rate, estimate, difference to the average, likely range, last played, mastery, own rating and status. A champion in the learning plan is listed there instead.
- **Rationale:** J-03. All stored games count, not only the season, because the estimate weighs them by age.
- **Scenarios:**
  - **S1** Given 5 wins in 9 games with Ahri on account A and 1 win in 1 game on account B, both ticked, then her row shows 10 games and 60.0%; with only A ticked it shows 9 games and 55.6%.
  - **S2** Given 6 games mid and 4 top with a champion, then its main role is mid.
  - **S3** Given champions in the group Parked, then only their number is shown until "Show" is chosen.
  - **S4** Given the filter "Jungle", then only champions with the main role jungle are listed; period and queue chosen on other pages do not count here.
  - **S5** Given the rows, when a column header is activated, then the rows are sorted by it inside each group, and once more turns the order round. At the start the most played stand first.
  - **S6** Given a champion on this page, when it is activated, then SCR-champion opens for it with all games and all roles.
  - **S7** Given no ticked account or no game, then the page says so as SCR-overview does; the learning plan stays.

### POOL-002 Estimate
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0007
- **Requirement:** THE SYSTEM SHALL calculate for each champion the win rate to expect as `(w + 100 × p) / (n + 100)`, where `w` and `n` are wins and games weighted by age (half after 90 days), and `p` is the player's average, weighted the same way, plus the general strength of the champion in its main role (CNTR), less `5 × 0.5^(g / 5)` points for `g` games ever played with the champion.
- **Rationale:** ADR-0005. Few games say little, so they are pulled towards the average. A champion that is strong for everybody starts higher.
- **Scenarios:**
  - **S1** Given an average of 52.0% and 7 wins in 10 games of today, then the estimate is 52.5% and the likely range (A-39) 46.4% to 58.5%.
  - **S2** Given a win of today and a loss 90 days ago, then they count as 1 win in 1.5 games.
  - **S3** Given an average of 52.0% and no game with a champion, then the estimate is 47.0%.
  - **S4** Given a row, then the range is drawn as a bar with the estimate as a point and the average as a dashed line, and a tooltip names the numbers.
  - **S5** Given an average of 52.0% and a champion that wins 51.2% for everybody in its main role and was never played, then the estimate is 48.2%.
  - **S6** Given no public number was loaded, then the general strength counts as 0.
- **Depends on:** STAT-002

### POOL-003 Champions I can rely on
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0007
- **Requirement:** THE SYSTEM SHALL show at the top how many champions the player can rely on, in total and per main role with their names: at least 20 games, an estimate not below the average, and not parked.
- **Rationale:** Mockup, accepted by the boss on 2026-12-28. Shows a gap in a role at a glance.
- **Scenarios:**
  - **S1** Given a champion with 20 games and an estimate equal to the average, then it counts; with 19 games, or with an estimate below, it does not.
  - **S2** Given no such champion for support, then its box shows 0 and `pool.role.none`.
  - **S3** Given the filter "Jungle", then the numbers at the top stay those of all roles.
  - **S4** Given the page, then the large picture is that of the champion with the highest estimate among these, or else of the most played one.

### POOL-004 Status
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0007
- **Requirement:** THE SYSTEM SHALL sort champions by itself: Main are the three most played of the last 90 days with 5 games or more in that time, Playing are the others with 5 games or more, Parked is the rest; a status the player chooses is kept instead.
- **Rationale:** Sorting some 50 champions by hand would be work before the first use (A-50).
- **Scenarios:**
  - **S1** Given 12, 9, 7, 6 and 4 games in the last 90 days with five champions, then the first three are Main, the fourth Playing, the fifth Parked.
  - **S2** Given the player sets a parked champion to Main, then it stays Main after a restart and after further games, and the three the app sorted there stay Main too.
  - **S3** Given a status chosen by the player, when "Automatic" is chosen, then the app sorts it by itself again.
  - **S4** Given "Learning" is chosen, then the champion moves to the learning plan with a goal of 20 games.
  - **S5** Given equal games in the last 90 days, then the champion played last comes first.
  - **S6** Given a champion of the learning plan among the three most played, then it takes no place in Main; the next one moves up.
  - **S7** Given only the keyboard, then a status is stored when it was chosen in the open list, not while moving through it.

### POOL-005 Own rating
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0007
- **Requirement:** WHEN the player rates a champion from 1 to 5, THE SYSTEM SHALL keep the rating and show it in the colour of own entries, with what each step means: how the player plays this champion compared with their own average, from "clearly worse" (1) over "about the same" (3) to "clearly better" (5). It never changes the estimate (A-05).
- **Rationale:** J-03 step 2. The player knows things the results do not show, and both stay visible side by side.
- **Scenarios:**
  - **S1** Given no rating, when 4 is chosen, then 4 of 5 are filled, also after a restart.
  - **S2** Given a rating of 4, when 4 is chosen again, then there is no rating.
  - **S3** Given only the keyboard, then every rating can be set and removed, and a screen reader says "4 of 5" and its meaning.
  - **S4** Given the list, then a line above it says what 1, 3 and 5 mean; pointing at a step says its meaning, with the limits of POOL-006.

### POOL-006 Where my rating and my results disagree
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0007
- **Requirement:** THE SYSTEM SHALL compare the own rating with the step of the estimate (1: more than 2 points below the average, 2: 0.7 to 2 points below, 3: within 0.7, 4: 0.7 to 2 points above, 5: more than 2 above) and say when they are two steps or more apart.
- **Rationale:** J-03 step 3; neutral words (`direction.md`, tone of voice).
- **Scenarios:**
  - **S1** Given a rating of 5 and an estimate 0.6 points below the average, then `pool.check.above` is shown; with a rating of 4 `pool.check.matches`.
  - **S2** Given a rating of 3 and an estimate 2.4 points above, then `pool.check.below` is shown.
  - **S3** Given no rating, then `pool.check.none`; given fewer than 10 games, then `pool.check.few`.

### POOL-007 Learning plan
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0007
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

### POOL-008 Worth learning
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0007
- **Requirement:** THE SYSTEM SHALL suggest up to five champions from the player's own games, each with its reason, and offer to put them into the learning plan or back into the pool.
- **Rationale:** Mockup, accepted by the boss on 2026-12-28. Only own numbers, no list from the internet.
- **Scenarios:**
  - **S1** Given lane opponents, then the two hardest ones met 5 times or more and lost to more often than not are suggested with the record, in the order of STAT-017.
  - **S2** Given 5 wins in 6 games with a champion, then it is suggested as a good start: 3 to 9 games ever, at least 60% won; at most two, the higher win rate first.
  - **S3** Given 10 games or more with a win rate above the average of POOL-002 and none for 60 days, then it is suggested to play it again; at most one, first for a role without a champion to rely on, then the higher win rate.
  - **S4** Given a champion that is Main, Playing, in the plan or parked by the player, then it is not suggested; one with two reasons is listed once, with the first.
  - **S5** Given nothing to suggest, then a sentence says so.
- **Depends on:** STAT-017

### POOL-009 Mastery
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0007
- **Requirement:** WHEN an account is updated, THE SYSTEM SHALL fetch its champion mastery with one request, at most once an hour, and show the points of the ticked accounts together.
- **Rationale:** Shows experience from before the stored games. As few requests as possible.
- **Scenarios:**
  - **S1** Given 300,000 points on account A and 12,400 on account B, both ticked, then "312k" is shown.
  - **S2** Given an update 10 minutes after the last one, then mastery is not asked for again.
  - **S3** Given Riot does not answer this request, refuses it or asks for a break, then the last stored points stay, the key counts as accepted and the matches are loaded.
  - **S4** Given a champion without points, then "–" is shown.
- **Depends on:** ACC-011

### POOL-010 Own entries are safe
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0007
- **Requirement:** THE SYSTEM SHALL store status, rating, goal and note per champion for the player, independent of accounts, in the data file.
- **Rationale:** Riot cannot deliver these entries again, unlike the matches.
- **Scenarios:**
  - **S1** Given ratings and a plan, when an account is removed or the key is replaced, then they are unchanged.
  - **S2** Given ratings and a plan, when the data moves to another folder, then they are there too.
  - **S3** Given the data file of the version before, when the app starts, then all matches are kept and the pool is empty of own entries.
  - **S4** Given the dialog of the learning plan is open, when new matches arrive or the entry cannot be stored, then it stays open with the text; in the second case it says so.

## Out of scope

- A status "Wish": a champion never played goes into the plan with 0 games.
- Suggestions from public statistics (slice 5) and sharing with a team (v2).
