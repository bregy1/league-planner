# Delta of CR-0088

## ADDED

### POOL-014 Opponents without an answer
- **Status:** approved · **Priority:** MVP · **Since:** CR-0088
- **Requirement:** THE SYSTEM SHALL show on SCR-pool for the chosen lane how many of its opponents a champion of the player is an answer to, and name those without one.
- **Rationale:** The boss, 2027-01-01: "we found that champ1 and champ2 cannot be countered by you".
- **Scenarios:**
  - **S1** Given the lane mid, then its opponents are all champions with a noticeable share of the games there (A-65), and the box says for how many of them there is an answer, who has none, and in how many percent of the games these are played.
  - **S2** Given a champion of the pool with 10 games or more in this lane, a merged matchup of +0.8 (CNTR-003) and +0.3 from own games (CNTR-004), then it is an answer: both together are +1.0 or more, and the win rate to expect is 50% or more. With +0.6 and +0.3 it is none.
  - **S3** Given a champion that is parked or "Bad at it", then it is no answer. One with fewer than 10 games in this lane, or in the learning plan, is none either, but it is named as "nearly": it needs games.
  - **S4** Given an opponent about which there are no numbers for any of the own champions, then it counts neither as answered nor as open, and the box says how many are not known yet.
  - **S5** Given the list is opened, then each opponent has its share of the games, the best answer, the matchup and the win rate to expect, those without an answer first and then the most played; every column sorts.
  - **S6** Given the first visit, then the lane is the one played most in the last 90 days; every other one can be chosen, also one without an own champion, and it stays chosen while the app is open.
- **Depends on:** CNTR-003, CNTR-004, POOL-012

### POOL-015 Who would close the gap
- **Status:** approved · **Priority:** MVP · **Since:** CR-0088
- **Requirement:** WHERE opponents have no answer, THE SYSTEM SHALL suggest up to three champions that are good into them, each with the opponents it answers and the way into the learning plan.
- **Rationale:** The boss, 2027-01-01. Public win rates may decide here; that is their only way into the champion pool.
- **Scenarios:**
  - **S1** Given the open opponents, then a champion gets one point for each percent of the games that is played by those it is good into (merged matchup of +1.0 or more), 3 points when it brings AD or AP that no answer of the player has, and half a point for each typical label (S3). The one with the most points comes first; what it answers is then taken out, and the next one is found for the rest.
  - **S2** Given a champion with less than 49% win rate of everybody in this lane, one the player parked or is bad at, or one that is good into none of them, then it is not suggested.
  - **S3** Given 5 or more pairs of an open opponent and a champion good into it, then the box names the labels that 40% or more of these champions have and that are 1.5 times as frequent among them as in the lane, at most four, such as "Melee, Mobile, AD".
  - **S4** Given a champion in the learning plan or with fewer than 10 games that is good into an open opponent, or brings the missing AD or AP, then it comes before all new ones as "play more of it", with its number of games.
  - **S5** Given AD is played in less than 20% of the games in the lane, then it is not missing; the same for AP.
  - **S6** Given "Learn", then the champion is in the learning plan, and the box counts it from then on by S4.
  - **S7** Given nobody would close a gap, or there is none, then a sentence says so.
- **Depends on:** POOL-014, POOL-007, SCOUT-038

### POOL-016 Numbers of the open opponents
- **Status:** approved · **Priority:** MVP · **Since:** CR-0088
- **Requirement:** WHILE SCR-pool is open, THE SYSTEM SHALL load the public numbers of the ten most played opponents without an answer that are not there yet.
- **Rationale:** What such an opponent has against everybody says who is good into it, with one question for each instead of one for each champion of the lane (ADR-0003).
- **Scenarios:**
  - **S1** Given numbers of 2 of 5 open opponents are there, then only the other 3 are asked for, by the rules of CNTR-002 and after the own champions, and the box says "2 of 5 loaded" and fills in.
  - **S2** Given another lane is chosen or the page is left, then what was not asked for yet is not asked for any more.
  - **S3** Given no connection, then the box shows what is there and says that numbers are missing.
- **Depends on:** CNTR-001, CNTR-002

### SCOUT-053 The label "Anti-dive"
- **Status:** approved · **Priority:** MVP · **Since:** CR-0088
- **Requirement:** THE SYSTEM SHALL know the label "Anti-dive" for champions that stop somebody who jumps at them or their carry, and propose it for a first list.
- **Rationale:** The boss, 2027-01-01, named it as a type of its own. Riot's words say nothing about it.
- **Scenarios:**
  - **S1** Given the first start with this version, then the champions of the list have the label as a proposal; on SCR-labels it is given and taken away like every other one.
  - **S2** Given Naafiri, then it has "Burst"; given Zyra, then it has "AoE"; what was changed by hand for them stays.
- **Depends on:** SCOUT-038, SCOUT-039

## MODIFIED

### SET-018 Maths
- **Status:** approved · **Priority:** MVP · **Since:** CR-0046
- **Requirement:** THE SYSTEM SHALL explain on the page SCR-docs, in the section "Maths", how it works out the champion pool, counters, blind picks, the gaps in the pool, bans, the pick advice, lanes, synergies and strengths, each with the question it answers, the formula in words, one worked example, and what the number does not know.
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

## REMOVED

None.
