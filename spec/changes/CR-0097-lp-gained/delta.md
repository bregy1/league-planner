# Delta of CR-0097

## ADDED

### STAT-045 LP of a game
- **Status:** approved · **Priority:** MVP · **Since:** CR-0097
- **Requirement:** THE SYSTEM SHALL show in the list of games on a profile how many LP each game in solo, flex or Ranked 5s gained or lost, worked out from the rank before and after it.
- **Rationale:** The boss, 2027-01-02: "Instead of vision/minute score I like LP gained score on the profile".
- **Scenarios:**
  - **S1** Given Diamond II with 30 LP after 100 games, then Diamond II with 52 LP after 101, and one game that ended between, then this game shows "+22".
  - **S2** Given Diamond I with 80 LP before and Master with 5 LP after a game, then it shows "+25"; given Diamond II with 0 LP before and Diamond III with 75 LP after, then "−25".
  - **S3** Given three games between two looks that brought 41 LP together, then each of them shows "+41 in 3", and pointing at it says that only the sum is known.
  - **S4** Given no look before the game, more than ten games between two looks, or a game between them that is not loaded yet, then the game shows "–", and pointing at it says why.
  - **S5** Given a new season began between two looks, then no game gets a number out of them.
  - **S6** Given LP that went without a game, such as decay or a dodge, and a look between that and the next game, then no game shows them.
  - **S7** Given several chosen accounts, then each game goes by the rank of its own account.
  - **S8** Given a tournament, normal, ARAM or Arena game, then it shows "–".
  - **S9** Given the list is sorted by LP, then a game with a shared number counts with its part of the sum.
  - **S10** Given the profile of somebody else, then it is the same there, with the looks this PC has.
- **Depends on:** STAT-005, ACC-007, ACC-019

### ACC-019 Look at the rank between games
- **Status:** approved · **Priority:** MVP · **Since:** CR-0097
- **Requirement:** WHILE the app is open and has a Riot key that works, THE SYSTEM SHALL ask Riot every 15 minutes for the ranks of each own account that played a ranked game in the last 7 days.
- **Rationale:** STAT-045. A game takes longer than 15 minutes, so most games get a number of their own. One small question for each account.
- **Scenarios:**
  - **S1** Given 16 accounts of which three played this week, then three questions are asked every 15 minutes, and no list of games.
  - **S2** Given an own update began or looked at an account within these 15 minutes, then that look counts; given an update that loads matches for longer, then the ranks are asked for meanwhile.
  - **S3** Given an unchanged rank, then nothing new is stored.
  - **S4** Given no key, a rejected key, no connection or a fault at Riot, then it is tried again with the next round, and nobody is told: the update says it (ACC-008); given one account whose answer cannot be read, then the others are asked all the same.
  - **S5** Given any look at a rank, by an update, for a team or out of the shared database, then it is kept in the same way, with the time at which the rank was read, and an older one does not take the place of a newer one.
  - **S6** Given an account is deleted or is another player by now, then its looks go with it.
- **Depends on:** ACC-007, ACC-008

## MODIFIED

### STAT-005 Recent games
- **Status:** approved · **Priority:** MVP · **Since:** CR-0002
- **Requirement:** THE SYSTEM SHALL list the games of the page on SCR-overview and SCR-profile, newest first, with result, champion, opponent, role, kills, deaths, assists, KDA, CS per minute, gold difference at 15 minutes, LP gained, queue, account and time.
- **Rationale:** Feature map and mockup. The boss, 2027-01-02: LP gained in place of vision per minute.
- **Scenarios:**
  - **S1** Given 400 games, when SCR-overview opens, then the newest 20 are listed, and 20 more with each click on `stat.showMore`.
  - **S2** Given a game in which Riot names no role, then role, opponent and gold difference show "–" and the game still counts.
  - **S3** Given a game that ended today, then its time is "today", judged by the clock of this PC.

### STAT-022 Games with this champion
- **Status:** approved · **Priority:** MVP · **Since:** CR-0004
- **Requirement:** THE SYSTEM SHALL list on SCR-champion the games of the page as STAT-005 does, without the column for the own champion, and with vision per minute in place of LP gained.
- **Rationale:** Mockup, 2026-12-28. Vision per minute is one of the key numbers of this page (STAT-003).
- **Scenarios:**
  - **S1** Given 30 games with Ahri and 10 with others, when the page of Ahri opens, then the newest 20 games with Ahri are listed, and the other 10 after a click on `stat.showMore`.
- **Depends on:** STAT-005

### SET-018 Maths
- **Status:** approved · **Priority:** MVP · **Since:** CR-0046
- **Requirement:** THE SYSTEM SHALL explain on the page SCR-docs, in the section "Maths", how it works out the champion pool, counters, blind picks, the gaps in the pool, bans, the pick advice, lanes, synergies, strengths and the numbers of one game, each with the question it answers, the formula in words, one worked example, and what the number does not know.
- **Rationale:** The boss, 2026-12-31: "I really like to have an overview how counters are calculated for example. It has to be well structured, not bloated, but still with detail"; and 2027-01-01: "The second section is basically maths, but all under docs".
- **Scenarios:**
  - **S1** Given a topic is chosen, then only this one is there; when the player comes back to the page, then it is still chosen.
  - **S2** Given the worked example of a topic, then every step shows its numbers, and the results are worked out by the same functions as everywhere else in the app.
  - **S3** Given a window of 1366 x 768, then the question, the formula and the example of each topic are seen without scrolling.
  - **S4** Given no account, no team and no internet, then the page is complete all the same.
  - **S5** Given the examples, then their champions are real and their players and numbers are marked as invented.
  - **S6** Given the topic "Lanes", then the example follows one lane from the stored games of two champions to the call on the map, and one line says what a clearly won lane is worth for the game.
  - **S7** Given the topic "Synergies", then the example follows one pair from its games to "together", and one line says how a pair against a pair is worked out.
  - **S8** Given "What it does not know" of the lanes, then it names what was tested and did not hold: champions that often win their lane do not win more matches (49 to 51%), and outscaling is a tendency without proof.
  - **S9** Given the topic "One game", then the example goes from the numbers of one game to per minute, share of the team and kill participation, then to what is usual and how far this game is from it, and last to the lead of the team at one minute.
  - **S10** Given the topic "One game", then one line says how the LP of a game are worked out, and when several games share one number.
