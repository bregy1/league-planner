# Delta of CR-0026

## ADDED

### DRAFT-019 Strong champions of the patch
- **Status:** approved · **Priority:** MVP · **Since:** CR-0026
- **Requirement:** WHILE the first three bans of a side are open, THE SYSTEM SHALL list the champions that win most over everybody in this patch and are still left, with role, win rate and number of games.
- **Rationale:** The boss: "usually initial bans are op picks, depending on patch (so would be good to list those)".
- **Scenarios:**
  - **S1** Given public numbers of this patch, then up to five champions are listed, the strongest first; only those that are played often in their role count.
  - **S2** Given one of them is known by a player of theirs or ours, then the row says by whom.
  - **S3** Given a champion of the list is banned, picked or gone, then the next one takes its place.
  - **S4** Given no public numbers, then the list is not shown.

### DRAFT-020 Which lane is picked blind
- **Status:** approved · **Priority:** MVP · **Since:** CR-0026
- **Requirement:** WHILE two or more roles of ours are open, THE SYSTEM SHALL say which of them is picked before its opponent, and let the player choose another one.
- **Rationale:** The boss: "On blue side, the blind pick should be clear, on red side we decide for one, which is selectable".
- **Scenarios:**
  - **S1** Given we pick second, then the fourth pick is blind and the fifth one can answer; a button for each open role chooses the blind one, and the proposal is the role with the smallest chance of being countered (DRAFT-018).
  - **S2** Given we pick first and their fourth pick shows its role, then our role against it can answer and the other open one is blind, without a choice.
  - **S3** Given the chosen role has picked, or their champion in it is known, then the proposal is worked out again.
  - **S4** Given another lane is chosen, then the advice for bans follows at once, and it stays with the game.
  - **S5** Given jungle or bot is open together with top or mid, then the proposal names jungle or bot as the one to pick early, unless it is countered in 65% or more.

### DRAFT-021 What the last two bans are for
- **Status:** approved · **Priority:** MVP · **Since:** CR-0026
- **Requirement:** WHILE the fourth or fifth ban of ours is next, THE SYSTEM SHALL name the champions that would hurt our blind pick most, and those that are good into our picks together.
- **Rationale:** The boss: "the 4th and 5th bans are something for our blind pick, or in some scenarios something which counters the whole team".
- **Scenarios:**
  - **S1** Given a blind lane in top or mid, then the champions their player of this role knows are listed by how far they are ahead of our best champion there, with the chance that they are taken. Our champions of the lane are ranked without the open opposing lane: own results, general strength and the points into their known picks.
  - **S2** Given a champion that a player of theirs with an open role takes with a chance of 10% or more, whose matchups into our picks add up to 2 points or more, then it is listed as "into our comp" with the picks it is good against; how many of ours these are does not count.
  - **S3** Given nothing reaches 2 points, then the page says that no ban stands out (DRAFT-013).
  - **S4** Given their player of the role has picked already, then the lane is no longer protected.
  - **S5** Given the blind lane is support, then a ban protects it only from a chance of 50% on that our champion is countered; given jungle or bot, only from 65% on.

## MODIFIED

### DRAFT-014 Advice for our ban
- **Status:** approved · **Priority:** MVP · **Since:** CR-0015
- **Requirement:** WHILE it is our turn to ban, THE SYSTEM SHALL list the champions whose loss costs them most, times how likely they take them.
- **Rationale:** A ban only helps if they would have taken the champion and have nothing as good.
- **Scenarios:**
  - **S1** Given none reaches 2 points, then the page says that no ban stands out.
  - **S2** Given they have picked a role, then its champions are not suggested any more.
  - **S3** Given a champion that is also the advice for one of our open roles, or as good as it, then the row says that we want it too, because a ban takes it from both teams.
  - **S4** Given one of the first three bans, then the row says of which kind it is: strong in this patch, against one player, or for our first pick. A ban for our first pick in jungle or bot is named only when that pick is countered in 65% or more.
