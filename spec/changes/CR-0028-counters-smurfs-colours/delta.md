# Delta CR-0028

## ADDED

### STAT-026 Win rates in colour
- **Status:** approved · **Priority:** MVP · **Since:** CR-0028
- **Requirement:** THE SYSTEM SHALL colour the text and the ground of every counted win rate in a table on a scale from red over no colour at 50% to green, the paler the fewer games are behind it.
- **Rationale:** The boss, 2026-12-31: "What if we just colorise the winrate percentage … in a color grade between being super red or super green! Use background and color for that."
- **Scenarios:**
  - **S1** Given 65% and 35% from 200 games each, then the first is strongly green and the second strongly red; further away from 50% the colour does not get stronger.
  - **S2** Given 100% from 2 games and 60% from 80, then the second has the stronger colour.
  - **S3** Given 50%, then there is no colour.
  - **S4** Given such a column, then there is no bar beside the number, and sorting goes by the number as before.
  - **S5** Given an estimate, a win rate to expect or the number of a source, then it has no such colour, because nobody has played it.

Strength of the colour, from 0 to 1: `min(1, |win rate − 50| / 15) × games / (games + 10)`.

## MODIFIED

### CNTR-005 What do I play into this pick?
- **Status:** approved · **Priority:** MVP · **Since:** CR-0009
- **Requirement:** WHEN the player chooses an enemy champion on SCR-counter, THE SYSTEM SHALL list the champions of the pool with the chosen main role, the highest win rate to expect first, with the matchup and the number of public games behind it, the own record in it, how well the player plays the champion, the own mark and the note.
- **Rationale:** J-04, "a pick within ten seconds that fits the player". The boss, 2026-12-31: "The amount of matches is actually really interesting."
- **Scenarios:**
  - **S1** Given the role mid and "Zed", then all mid champions of the pool are listed and the three best also stand at the top.
  - **S2** Given two champions less than 2 points apart, then the page calls it a tie; the three at the top are compared with the best one.
  - **S3** Given no champion of the pool in this role, then `counter.nobody` leads to the champion pool.
  - **S4** Given the first visit, then the role is the one the player plays most; the role stays chosen while the app is open, the enemy is asked for each time (CNTR-006.S3).
  - **S5** Given 9,000 games at one source and 7,000 at the other, then the row says 9,000, because both count mostly the same games (CNTR-003); without a public number for the pair it says none.
- **Depends on:** CNTR-004

### CNTR-013 Which results count (was: "Only the public numbers")
- **Status:** approved · **Priority:** MVP · **Since:** CR-0010
- **Requirement:** THE SYSTEM SHALL offer at the top right of SCR-counter which results count (all players, own results included, only my results), calculate every win rate in a matchup from these alone, and name the choice in a label below the enemy champion.
- **Rationale:** Boss, 2026-12-28: to switch between "official counters" and "myself playing", because few own games may mislead. Boss, 2026-12-31: "show only own results" as an option, and the label "just in case the top right was forgotten to choose".
- **Scenarios:**
  - **S1** Given "All players", Ahri with 51.0% and Zed with 51.2% in general, and a merged matchup of +2.4, then Ahri into Zed is 52.2%, whatever the player's own games say: 50%, plus the general strength of the own champion, minus that of the opponent, plus the matchup.
  - **S2** Given another choice, then the order of the list, the three at the top and the label follow it.
  - **S3** Given "All players", then own record, gold, mark and note are still shown, and the parts of the chosen row say that the own games do not count.
  - **S4** Given the first visit, then "Own results included" is chosen (CNTR-004); the choice stays while the app is open.
  - **S5** Given "Only my results", then the win rate is made of the own average, the own results on the champion, and the own games in the matchup, each pulled as in POOL-002 and CNTR-004, but without the general strength and the matchup of everybody.
  - **S6** Given "Only my results" and a champion never played into this enemy, then it has no win rate to expect, stands below all others and is none of the three at the top; if that is all of them, a sentence says so.
  - **S7** Given "Only my results", then the list has no column with public numbers, and the parts of the chosen row show them as not counted.
- **Depends on:** CNTR-003, CNTR-004

### ACC-015 Smurf account
- **Status:** approved · **Priority:** MVP · **Since:** CR-0025
- **Requirement:** THE SYSTEM SHALL mark an account whose level is low for its solo rank, or whose win rate in solo games is far above normal, as a smurf account, in the sidebar and beside the highest rank on SCR-overview.
- **Rationale:** The boss, 2026-12-30: "make a curve … to show a label 'smurf account'. On hover it says the reason, 'low level for this rank'". And 2026-12-31: "a winrate bigger than 65% indicates also a smurf, but only like 20 games or more actually. Winrate above 80% and 20+ games is 100% smurf."
- **Scenarios:**
  - **S1** Given level 99 at Platinum IV or higher, then the label is "smurf account" (`smurf.sure`).
  - **S2** Given level 200 at Diamond IV or 250 at Master, then the label is "smurf account?" (`smurf.likely`); with level 201 or 251 there is none.
  - **S3** Given the ranks between, then the limit rises by 50 levels with each tier and by 12.5 with each division: 50 at Gold IV, 100 at Platinum IV, 150 at Emerald IV, 200 at Diamond IV, and 250 from Master on. Below Gold there is no label because of the level.
  - **S4** Given the label, when the player points at it or reaches it by keyboard, then it says why: the level and the rank and that the level is low for it, or the win rate and in how many solo games, or both.
  - **S5** Given an account without a solo rank or without a known level, then the level gives no label.
  - **S6** Given a new match of the account, then its level is taken from there. Matches stored before are enough to know it, and Riot is never asked for the level alone.
  - **S7** Given 20 stored solo games or more, then the label is "smurf account?" above 65% and "smurf account" above 80%, whatever the level and the rank. The percentage counts as it is shown, without decimals.
  - **S8** Given 19 stored solo games, all won, then the win rate gives no label. Flex games never count here.
  - **S9** Given a level that says "smurf account?" and a win rate that says "smurf account", then the label is the surer one.

### SCOUT-029 Champions they can play
- **Status:** approved · **Priority:** MVP · **Since:** CR-0019
- **Requirement:** THE SYSTEM SHALL list for each player of a chosen team the champions of the role that they play, the one we would pick first on top, with the number of games, its value and the chance of being countered when it is picked blind.
- **Rationale:** The boss, 2026-12-29: "show the champs and sort by what you would pick"; "Lot of champs are not blindpickable"; "this should show champions which can be blind picked". And 2026-12-31: "The amount of matches is actually really interesting."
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
  - **S10** Given a champion, then the games of the player on it in the role stand beside its name, and after a click the sentence about the blind pick names how many public games are behind it.

The chance of being countered:

- A **counter** is a champion against which it is 2 points or more behind what both are worth in general.
- **Spread:** how far the matchups of a champion in its role are apart, each weighted by its games. What comes from chance alone is taken off: spread² = seen spread² − 2500 × number of matchups / games.
- **One champion of the opponent:** the matchup is pulled to the mean of all its matchups, the more the fewer games it has. The chance that it is a counter is the part of the bell curve below −2 points.
- **All of them together:** 1 − the product of (1 − chance of each).
- With fewer than 10,000 games of a champion in its role the spread is not known, and there is no general chance. Then the chance against the opponent needs a number against each of their known champions, and each number is pulled to 0 like in the advice (with 1,000 games it counts half).

### SCOUT-036 Smurf account of a player
- **Status:** approved · **Priority:** MVP · **Since:** CR-0025
- **Requirement:** THE SYSTEM SHALL mark a player of a team who has a smurf account (ACC-015) wherever the player heads a list on SCR-facts, and on SCR-teams as long as none of the known accounts looks like the main account.
- **Rationale:** The boss, 2026-12-30: "it should really be visible on the team overview as well". And 2026-12-31: "the smurf account I like to see in the team overview as well!"
- **Scenarios:**
  - **S1** Given a player with one account of level 80 at Diamond II, then "smurf account" stands at the name, and says in addition that the main account is not entered.
  - **S2** Given a second account of level 400 of the same player, with or without a rank, then on SCR-facts "+ smurf account" stands at the name, quieter than the other label, and names the account and the reason; on SCR-teams the label stands at the first account only.
  - **S3** Given the label, then no number, estimate or advice is another one because of it.
  - **S4** Given a second account whose level is not known yet, then it counts as the main account, because it may be the one.
  - **S5** Given two accounts that are both marked by ACC-015, one of them by its win rate, then none looks like the main account, and the label is the surer one of both.

## REMOVED

None.
