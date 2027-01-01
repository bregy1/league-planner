# Delta of CR-0096

## IN SCOPE

GAME-005, GAME-006

## MODIFIED

### GAME-001 Open a game from a list
- **Status:** approved · **Priority:** Later · **Since:** —
- **Requirement:** WHEN a game in a list of games is chosen, THE SYSTEM SHALL show SCR-game with this game in the place of the page it was chosen on.
- **Rationale:** The boss, 2026-12-31: "We also will have at some point to add the details for matches in the last played overview". 2027-01-01: "a mix of tabs and back buttons", and details open in the same tab with a way back.
- **Scenarios:**
  - **S1** Given the last games on SCR-overview, when one is chosen, then SCR-game names my champion, the lane opponent, won or lost, my score, queue, role, length and day.
  - **S2** Given it was opened from SCR-champion or from a profile in a tab, when "Back" is chosen, then that page is there as it was left, with its scroll position.
  - **S3** Given "Older" or "Newer", then the next game of the same list is shown with the same value, and at the end of the list the button is off.
  - **S4** Given an open game, when a page is chosen in the sidebar, then that page shows itself and the game is closed.
  - **S5** Given an Arena game, then it cannot be opened, because it has no two teams.
  - **S6** Given a stored game that cannot be read, then the page says so and "Back" works.
  - **S7** Given no connection and no key, then everything that is stored is shown: opening a game never asks Riot.
- **Depends on:** STAT-005, STAT-022, SET-034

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
