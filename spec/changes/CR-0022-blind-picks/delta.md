# Delta CR-0022

## ADDED

### DRAFT-018 Who picks early
- **Status:** approved · **Priority:** MVP · **Since:** CR-0022
- **Requirement:** WHILE a pick is next and two or more roles of ours are open, THE SYSTEM SHALL say which of them should pick early and which should wait, from the chance of being countered.
- **Rationale:** The boss, 2026-12-30, on "a hint which of your five should pick early": "okay 1-4".
- **Scenarios:**
  - **S1** Given an open role whose opponent has not picked, then the champion with the smallest chance of being countered counts, among the best known one and those less than 2 points behind it; under 35% the row of the role says "pick early", from 65% on "better wait", and pointing at it names the champion and the chance.
  - **S2** Given a role whose opponent has picked, then the row says that it can answer the champion they picked.
  - **S3** Given a role in between, without a known champion or without a number, then the row says nothing about it.
  - **S4** Given the hint, then the advice of DRAFT-012 and its order do not change.

### SCOUT-035 Win rates of a blind pick
- **Status:** approved · **Priority:** MVP · **Since:** CR-0022
- **Requirement:** THE SYSTEM SHALL show below the champions of a chosen team (SCOUT-029) a table of the known ones with their win rate over everybody in general, when picked blind, and as an answer.
- **Rationale:** The boss, 2026-12-30: "I also want statistics of win rates for blind picks etc., like we had in the video, right".
- **Scenarios:**
  - **S1** Given a champion with 10,000 games or more in its role, then the table shows its win rate in all games, "picked blind" (they answer with the best of seven champions for it) and "as an answer" (it is taken against the best of seven for it), the chance of being countered (SCOUT-029.S3), the number of games, and who plays it.
  - **S2** Given a second team, then one column more shows the win rate when the opponent of the role answers with the best champion they know.
  - **S3** Given fewer games, or no win rate of the champion in this role, then the columns that cannot be worked out show "–" and are last when sorted by them. The champion stays in the table.
  - **S4** Given the first look, then the highest win rate when picked blind is on top; a click on a heading sorts by it. More than 15 rows scroll inside (SET-013).
  - **S5** Given the table, then it says that the numbers are worked out from matchups and not counted, and that the results of the players are not in them.

How it is worked out: seven values from a bell curve reach 1.35 times its width above and below its middle on average. The middle and the width are those of the chance of being countered. These points are added to how strong the champion is in general, and turned into a win rate as in CNTR-003. Against known champions it is the expected lowest of their matchups, each as uncertain as its number of games says.

### CNTR-015 My champions as blind picks
- **Status:** approved · **Priority:** MVP · **Since:** CR-0022
- **Requirement:** WHILE no enemy is chosen on SCR-counter, THE SYSTEM SHALL show the table of SCOUT-035 for the own champion pool in the chosen role.
- **Rationale:** The boss, 2026-12-30: "statistics of win rates for blind picks". Alone, the same question comes up whenever I pick first.
- **Scenarios:**
  - **S1** Given a pool with three champions in the role, then the table lists these three, without a column for a player or an enemy team.
  - **S2** Given another role is chosen, then the table shows the champions of that role.
  - **S3** Given an enemy is chosen, then the table is gone, and the answers are there (CNTR-005).

## MODIFIED

### CNTR-006 Choose the enemy quickly
- **Status:** approved · **Priority:** MVP · **Since:** CR-0009
- **Requirement:** THE SYSTEM SHALL offer a search over all champions and the nine lane opponents met most in the chosen role as pictures, and show answers only once one is chosen.
- **Rationale:** Champion select leaves little time. The boss, 2026-12-28: "it is empty per default and lets select a champion"; 2026-12-29: "when opening other tab keep the last state, and add a proper clear button".
- **Scenarios:**
  - **S1** Given the search, when "ze" is typed and Enter pressed, then the first champion offered is chosen.
  - **S2** Given only the keyboard, then every step works, and a screen reader says the names of the pictures.
  - **S3** Given the first visit since the start of the app, then no enemy is chosen, and only the role, the search, the pictures and the table of CNTR-015 are there.
  - **S4** Given an enemy is chosen, then its picture and name lead the page, with the role and "Choose another enemy" beside each other.
  - **S5** Given an enemy is chosen, when the player goes to another page and comes back, by whatever way, then the page is as it was left.
  - **S6** Given "Clear" (`counter.clear`), then the page is as on the first visit, with the role kept.

### SCOUT-029 Champions they can play
- **Status:** approved · **Priority:** MVP · **Since:** CR-0019
- **Requirement:** THE SYSTEM SHALL list for each player of a chosen team the champions of the role that they play, the one we would pick first on top, with its value and the chance of being countered when it is picked blind.
- **Rationale:** The boss, 2026-12-29: "show the champs and sort by what you would pick"; "Lot of champs are not blindpickable"; "this should show champions which can be blind picked".
- **Scenarios:**
  - **S1** Given a second team, then the value is the one of DRAFT-012 before the draft: how well the player plays it, how strong it is, and its matchups against what the enemies probably take. Without one it leaves the matchups out.
  - **S2** Given champions with fewer than 10 games (and not known by mastery, DRAFT-013), then they stand after all others, say "few games" and have no value.
  - **S3** Given a known champion with a chance under 35%, then it says "blind pick"; from 65% on it says "wait for their pick"; between them it shows only the chance. The chance is the one against the opponent of the role, else the general one. Without either it shows none. Under 5% and over 95% it says only that.
  - **S4** Given a click on a champion, then at most three short sentences say why, among them the champion it loses to, and below them one sentence with both chances.
  - **S5** Given "Can be blind picked", then only those that say "blind pick" are listed.
  - **S6** Given "What they can play", then the same is shown for the other team, seen from them.
  - **S7** Given more than eight champions, then the list scrolls inside.
  - **S8** Given "Good as an answer", then only the champions are listed that are 2 points or more ahead of a champion the opponent knows, and each names these champions, at most three. Without a second team it lists those that say "wait for their pick": their matchups are the furthest apart, so they are the best answers too.
  - **S9** Given the same champion in general and against an opponent, then the general chance is the one against somebody who plays seven champions of the role as often as everybody does, and the other one is about the known champions of exactly this opponent.

The chance of being countered:

- A **counter** is a champion against which it is 2 points or more behind what both are worth in general.
- **Spread:** how far the matchups of a champion in its role are apart, each weighted by its games. What comes from chance alone is taken off: spread² = seen spread² − 2500 × number of matchups / games.
- **One champion of the opponent:** the matchup is pulled to the mean of all its matchups, the more the fewer games it has. The chance that it is a counter is the part of the bell curve below −2 points.
- **All of them together:** 1 − the product of (1 − chance of each).
- With fewer than 10,000 games of a champion in its role the spread is not known, and there is no general chance. Then the chance against the opponent needs a number against each of their known champions, and each number is pulled to 0 like in the advice (with 1,000 games it counts half).
