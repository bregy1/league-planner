# Matches (`MATCH`)

The matches of the own team in the leagues: who, when, how it went, and the draft of every game.

- **Journeys:** J-09 · **Screens:** SCR-matches, SCR-match · **NFRs:** NFR-PERF-001, NFR-OFFL-001, NFR-ACC-001, NFR-INTL-001 · **Mockup:** `../design/mockups/matches.html`

**Match:** two teams on one day, with any number of games. **Game:** one of them, with its draft and its result.

## Requirements

### MATCH-001 Create a match
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** WHEN the player chooses an enemy team, a date and a league, THE SYSTEM SHALL create a match with its first game.
- **Rationale:** The boss, 2026-12-28: "we can select 2 teams and create a new match with a date. Then, it is either alpine league, or prime league".
- **Scenarios:**
  - **S1** Given the form, then "With draft" and "Fearless" are ticked, and the league is that of the last match.
  - **S2** Given a match with a draft, when it is created, then the draft of game 1 opens.
  - **S3** Given no enemy team, then the form says so and leads to the teams.

### MATCH-002 As many games as were played
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** WHEN the player adds a game, THE SYSTEM SHALL append it to the match and open it.
- **Rationale:** The boss: "The draft can be extended to as many matches as the user likes".
- **Scenarios:**
  - **S1** Given a game in which we picked first, when the next one is added, then they pick first in it; this can be changed.
  - **S2** Given a game that was added by mistake, then it can be removed.

### MATCH-003 Result of a game
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** WHEN the player enters that a game was won or lost, THE SYSTEM SHALL store it and show the score of the match.
- **Rationale:** The boss: "save the real match history by hand".
- **Scenarios:**
  - **S1** Given one game won and one without a result, then the score is 1:0 and the match counts as running.
  - **S2** Given a wrong entry, when the same button is pressed again, then the game has no result.

### MATCH-004 A match without a draft
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** WHERE a match is without a draft, THE SYSTEM SHALL ask for the results only.
- **Rationale:** The boss: "It can be with or without draft however. Usually we want it with draft".
- **Scenarios:**
  - **S1** Given such a match, when the player adds the draft later, then the results stay.

### MATCH-005 Kept until deleted
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** THE SYSTEM SHALL store every entry of a match at once and keep it until the player deletes the match.
- **Rationale:** The boss: "A draft is persisted per default, but can be manually deleted".
- **Scenarios:**
  - **S1** Given a draft with four picks, when the app is closed and started, then the draft is there with four picks.
  - **S2** Given "Delete", in the list or in the match, then the row asks once, names the match with its date and the number of its games, and deletes it with the second click.
  - **S3** Given a deleted or archived enemy team, then its matches stay with its name, picks and results; without the team there is no advice.
  - **S4** Given an entry that could not be stored, then it stays on the page, the page says so and offers to try again; everything else can still be entered and seen, and the advice says that it does not know this entry.

### MATCH-006 Match history
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** THE SYSTEM SHALL list all matches on SCR-matches, the newest first, each with date, opponent, league, score and the picks of every game.
- **Rationale:** The boss: "We want a match history here".
- **Scenarios:**
  - **S1** Given three matches, one of them next week, then that one stands first and says that it is still to come.
  - **S2** Given a click on a match, then it opens where it was left.
  - **S3** Given no match yet, then a sentence says what the page is for, above the form for a new one.
  - **S4** Given a game that was won, then its whole row is green and says "Won"; a lost one is red and says "Lost"; the head of a match that is decided has the colour of the match.
  - **S5** Given more than five matches, then the older ones are one line each with date, opponent and score, and open with a click.

### MATCH-007 Our games together
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** THE SYSTEM SHALL show over all games with a result how many were won, and the champions we picked most with their wins.
- **Rationale:** The boss: "statistics about our actual team games only".
- **Scenarios:**
  - **S1** Given five games with a result, three of them won, then the page says "3 of 5".
  - **S2** Given a game without a result, then it does not count.

### MATCH-008 Another date or league
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** WHEN the player changes the date or the league of a match, THE SYSTEM SHALL store it and keep the games of the match as they are.
- **Rationale:** Match days are postponed, and dates are mistyped. Without this the match would have to be deleted with its drafts (A-111).
- **Scenarios:**
  - **S1** Given a match with a draft, when its date is changed, then the list shows the new date, and the draft is as it was.
  - **S2** Given a match whose enemy team is deleted, then its date and league can only be read (A-108).

## Out of scope

- Loading the games from Riot by themselves. Custom games are not public; whether games with a tournament code are delivered is not verified (ADR-0003). Until then results are entered by hand.
- More statistics of the own games (roadmap).
