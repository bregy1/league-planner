# Matches (`MATCH`)

The matches of the own team in the leagues: who, when, how it went, and the draft of every game.

- **Journeys:** J-09 · **Screens:** SCR-matches, SCR-match · **NFRs:** NFR-PERF-001, NFR-OFFL-001, NFR-ACC-001, NFR-INTL-001 · **Mockup:** `../design/mockups/matches.html` (without MATCH-009 to MATCH-012)

**Match:** two teams on one day, with any number of games. **Game:** one of them, with its draft and its result.

## Requirements

### MATCH-001 Create a match
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0015
- **Requirement:** WHEN the player chooses an enemy team, a date and a league, THE SYSTEM SHALL create a match with its first game.
- **Rationale:** The boss, 2026-12-28: "we can select 2 teams and create a new match with a date. Then, it is either alpine league, or prime league".
- **Scenarios:**
  - **S1** Given the form, then "With draft" and "Fearless" are ticked, and the league is that of the last match.
  - **S2** Given a match with a draft, when it is created, then the draft of game 1 opens.
  - **S3** Given no enemy team, then the form says so and leads to the teams.

### MATCH-002 As many games as were played
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0015
- **Requirement:** WHEN the player adds a game, THE SYSTEM SHALL append it to the match and open it.
- **Rationale:** The boss: "The draft can be extended to as many matches as the user likes".
- **Scenarios:**
  - **S1** Given a game in which we picked first, when the next one is added, then they pick first in it; this can be changed.
  - **S2** Given a game that was added by mistake, then it can be removed.

### MATCH-003 Result of a game
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0015
- **Requirement:** WHEN the player enters that a game was won or lost, THE SYSTEM SHALL store it and show the score of the match.
- **Rationale:** The boss: "save the real match history by hand".
- **Scenarios:**
  - **S1** Given one game won and one without a result, then the score is 1:0 and the match counts as running.
  - **S2** Given a wrong entry, when the same button is pressed again, then the game has no result.

### MATCH-004 A match without a draft
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0015
- **Requirement:** WHERE a match is without a draft, THE SYSTEM SHALL ask for the results only.
- **Rationale:** The boss: "It can be with or without draft however. Usually we want it with draft".
- **Scenarios:**
  - **S1** Given such a match, when the player adds the draft later, then the results stay.

### MATCH-005 Kept until deleted
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0015
- **Requirement:** THE SYSTEM SHALL store every entry of a match at once and keep it until the player deletes the match.
- **Rationale:** The boss: "A draft is persisted per default, but can be manually deleted".
- **Scenarios:**
  - **S1** Given a draft with four picks, when the app is closed and started, then the draft is there with four picks.
  - **S2** Given "Delete", in the list or in the match, then the row asks once, names the match with its date and the number of its games, and deletes it with the second click.
  - **S3** Given a deleted or archived enemy team, then its matches stay with its name, picks and results; without the team there is no advice.
  - **S4** Given an entry that could not be stored, then it stays on the page, the page says so and offers to try again; everything else can still be entered and seen, and the advice says that it does not know this entry.

### MATCH-006 Match history
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0015
- **Requirement:** THE SYSTEM SHALL list all matches on SCR-matches, the newest first, each with date, opponent, league, score and the picks of every game.
- **Rationale:** The boss: "We want a match history here".
- **Scenarios:**
  - **S1** Given three matches, one of them next week, then that one stands first and says that it is still to come.
  - **S2** Given a click on a match, then it opens where it was left.
  - **S3** Given no match yet, then a sentence says what the page is for, above the form for a new one.
  - **S4** Given a game that was won, then its whole row is green and says "Won"; a lost one is red and says "Lost"; the head of a match that is decided has the colour of the match.
  - **S5** Given more than five matches, then the older ones are one line each with date, opponent and score, and open with a click.

### MATCH-007 Our games together
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0015
- **Requirement:** THE SYSTEM SHALL show over all games with a result how many were won, and the champions we picked most with their wins.
- **Rationale:** The boss: "statistics about our actual team games only".
- **Scenarios:**
  - **S1** Given five games with a result, three of them won, then the page says "3 of 5".
  - **S2** Given a game without a result, then it does not count.

### MATCH-008 Another date or league
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0015
- **Requirement:** WHEN the player changes the date or the league of a match, THE SYSTEM SHALL store it and keep the games of the match as they are.
- **Rationale:** Match days are postponed, and dates are mistyped. Without this the match would have to be deleted with its drafts (A-111).
- **Scenarios:**
  - **S1** Given a match with a draft, when its date is changed, then the list shows the new date, and the draft is as it was.
  - **S2** Given a match whose enemy team is deleted, then its date and league can only be read (A-108).

### MATCH-009 Results from Riot
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0017
- **Requirement:** WHEN Riot lists a tournament game between both teams on the day of a match, THE SYSTEM SHALL fill the next game of the match with its result, its picks with their roles, and its bans.
- **Rationale:** The boss, 2026-12-28: "if tournament code possible of course add it, it would then automatically get the results". A test with a real key on the same day showed that Riot lists these games with a tournament code and all ten players.
- **Scenarios:**
  - **S1** Given a match with one empty game, and at Riot two tournament games of that day, the first won and the second lost, then game 1 says "Won", a game 2 is added that says "Lost", both show ten picks, and the score is 1:1.
  - **S2** Given a tournament game of that day with fewer than three of our players on one side or fewer than two of theirs on the other, then it is left out. Of a team with fewer players entered, all of them are needed (A-112).
  - **S3** Given a remake, or a game that was broken off, then it is left out.
  - **S4** Given a player with several accounts, then it does not matter which one played.
  - **S5** Given a game that began at half past midnight, then it belongs to the match of the day before and never to one of the new day; from six in the morning on it is the other way round.
  - **S6** Given two matches on one day, then each gets the games against its own enemy team, and no game stands in two matches.
  - **S7** Given a game for which Riot names no bans, then its picks and its result are there, and its draft counts as complete.

### MATCH-010 What was entered by hand stays
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0017
- **Requirement:** THE SYSTEM SHALL fill only what is empty in a game, and change nothing that the player entered.
- **Rationale:** The draft is entered live and in its real order, which Riot does not tell. An entry that changes by itself would cost the trust in all others.
- **Scenarios:**
  - **S1** Given a game with its draft and without a result, when Riot has a game with the same picks, then the game gets the result, and its draft stays as it was entered.
  - **S2** Given a result entered by hand, then it stays, also when Riot says otherwise.
  - **S3** Given a draft that was only an exercise, with fewer than half of its picks in the game at Riot, then that game goes to the next empty one, or is added (A-113).
  - **S4** Given a game from Riot that the player removed, or whose result they took back, then it does not come back.
  - **S5** Given game 1 without a draft and a draft of game 2, when Riot has a game with only half of the picks of that draft, then it goes to game 1 (A-113).
  - **S6** Given an entry made before the page knew that the game came from Riot, then a draft with three bans or picks or more stays as it was entered, and a shorter one gives way to the one from Riot.
  - **S7** Given a champion that is being typed while a game is added from Riot, then the text stays in the field.

### MATCH-011 When it looks
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0017
- **Requirement:** WHILE the day of a match lasts, THE SYSTEM SHALL look for its games at Riot when the app starts and every ten minutes.
- **Rationale:** On a match day the score should follow by itself. The rest of the time it would cost requests for nothing.
- **Scenarios:**
  - **S1** Given a match today, when a game has been listed at Riot, then it is there ten minutes later at the latest.
  - **S2** Given a match whose day has passed, then it is looked for once more, and never again by itself. A look that did not work is tried three times.
  - **S3** Given a match that is still to come, one whose enemy team was deleted, or no own team, then nothing is asked for.
  - **S4** Given another date for the match, then its games are looked for on the new day.
  - **S5** Given five players in the own team, then the lists of three of them are asked for, those with the fewest accounts, and a game that was read once is not asked for again while the app is open (A-114).
  - **S6** Given a game that Riot lists but does not deliver, or lists of our players that cannot be had, then the games that could come after a missing one wait for two looks, so that every game gets its right number; with the third look they are filled in. Looks count when ten minutes lie between them.

### MATCH-012 Say where the results come from
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0017
- **Requirement:** WHEN the day of a match has come, THE SYSTEM SHALL say on SCR-match how many of its games came from Riot, when it looked last, and what holds it up.
- **Rationale:** Otherwise nobody knows whether to wait or to enter the result by hand.
- **Scenarios:**
  - **S1** Given two games from Riot, then the page says "2 games from Riot" and when it looked.
  - **S2** Given no game at Riot yet, then the page says so; the result can be entered by hand as before.
  - **S3** Given a rejected key, no connection, no answer from Riot, or accounts of players that are not loaded, then the page says which of them.
  - **S4** Given "Look now", then it looks at once, also for a match of the past.

## Out of scope

- The order of the picks, who picked first, and which side was blue: they are not taken from Riot. Whoever wants them enters the draft (A-113).
- Tournament games in the numbers of the players and in the advice (roadmap, A-79).
- More statistics of the own games (roadmap).
