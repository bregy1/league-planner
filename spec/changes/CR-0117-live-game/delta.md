# Delta of CR-0117

## IN SCOPE

LIVE-001 to LIVE-009 (`spec/product/live-game.md`).

## MODIFIED

### SET-018 Maths
- **Status:** approved · **Priority:** MVP · **Since:** CR-0046
- **Requirement:** THE SYSTEM SHALL explain on the page SCR-docs, in the section "Maths", how it works out the champion pool, counters, blind picks, the gaps in the pool, bans, the pick advice, lanes, synergies, strengths, the numbers of one game, the tournament stats, the page "Unranked", the live game and the reality check, each with the question it answers, the formula in words, one worked example, and what the number does not know.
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
  - **S11** Given the topic "Tournament stats", then the example goes from one lane at 15 minutes to all games of a team, its drakes, its record with and without the first Baron, and on to what makes a splitpush and a hypercarry; every limit and every usual value stands among the fixed numbers.
  - **S12** Given the topic "Reality check", then the example goes from the counted games to their average length, and on to the games and hours that the mastery points suggest; it says that the points per game are a rough figure, and that the time spent dead in Arena is left out.
  - **S13** Given the topic "Unranked", then the example goes from the time in the three modes to its share beside ranked, a label in ARAM, and the upper half and average place in Arena with the place in the middle.
  - **S14** Given the topic "Live game", then the example goes from the spells and play rates of one player to the lane, and on to the call for a matchup and the labels, each with its limit.
