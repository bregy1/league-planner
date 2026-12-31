# Delta of CR-0038

## ADDED

### SCOUT-042 Lanes
- **Status:** draft · **Priority:** MVP · **Since:** CR-0038
- **Requirement:** WHILE two teams are chosen, THE SYSTEM SHALL show on SCR-facts for top, jungle, mid and bot how often each side wins the lane hard, who has prio, who scales, and answers for the chosen lane.
- **Rationale:** The boss, 2026-12-31: "Who wins lane and could be stomped? Hard winning or hard losing, or even? Prio early, mid and late game. Volatile?"
- **Scenarios:**
  - **S1** Given two teams, then each player stands there with the champion they play most in the role; another one of theirs can be chosen, and every number of the part follows.
  - **S2** Given both champions of a lane with 20 stored games or more in the role, then both chances to win it hard are shown, together with the share in which nobody does. From 9 points apart the lane is hard winning or hard losing, from 4 on winning or losing, else even.
  - **S3** Given a champion with fewer games in the role, then the lane says "too few games" and shows no chance.
  - **S4** Given 5 minions or more between the sides at 10 minutes, then the side with more has prio, with how often such a statement is right; else nobody has.
  - **S5** Given two champions with the label "snowball" or "early all-in" in one lane, then it is marked as volatile, with "label" as its origin.
  - **S6** Given a player with 54% won or more on the champion, a better matchup and a lane that is not losing, then the lane is one of our ways to win; the same for the enemy is a warning.
  - **S7** Given bot, then both champions of a side count together as one 2v2.
  - **S8** Given any statement, then its origin stands beside it: our data, public win rate, label or guides.
  - **S9** Given two teams, then a simple map of the Rift shows the three lanes with the champions of both sides at their half, each side's chance to win the lane hard, and the call. The line of a lane is coloured from our base up to where the lane stands, and in their colour from there on. Both junglers stand beside the river with their chances. A click on a lane opens its answers.
- **Depends on:** SCOUT-034, SCOUT-039

### SCOUT-047 Players in texts
- **Status:** draft · **Priority:** MVP · **Since:** CR-0038
- **Requirement:** WHEN a text on SCR-facts or SCR-match names a player, THE SYSTEM SHALL show the symbol of their lane before the name and open their profile in a tab with a click.
- **Rationale:** The boss, 2026-12-31: "In texts I like proper player references, so 'player1 gets fed, we lose', then I can click on player 1. Per default it should also have a small lane icon to the name."
- **Scenarios:**
  - **S1** Given a sentence with a player, then the name has the colour of the team, the symbol of the lane, and in words for a screen reader the name and the lane.
  - **S2** Given a click on the name, then the profile opens in a tab as in SCOUT-023, and the page keeps its place.
  - **S3** Given a sentence about a champion somebody plays, then the player is named with the champion behind it.
  - **S4** Given a player whose lane is not known, then the name stands without a symbol.
- **Depends on:** SCOUT-023, SCOUT-037

### SCOUT-043 Jungle gameplan
- **Status:** draft · **Priority:** MVP · **Since:** CR-0038
- **Requirement:** WHILE two teams are chosen, THE SYSTEM SHALL list the three lanes in the order in which they are worth the jungler's time, each with a call and its reasons.
- **Rationale:** The boss, 2026-12-31: "mostly also for jungle and mid to know where to go for … 'counter gank or lose' for a volatile lane … jungler wants to gank the most secure and consistent gank".
- **Scenarios:**
  - **S1** Given a lane that is losing, and is volatile or has an enemy gank setup, then the call is to countergank, and this counts most for the order.
  - **S2** Given two or more of these reasons, then the call is the first gank: they have prio, the lane is volatile, our laner has hard CC, our laner carries late.
  - **S3** Given we have prio and fewer than two reasons, then the call is to cover the lane instead of ganking.
  - **S4** Given nothing of it, then the lane is "only if free".
  - **S5** Given the two junglers, then a box says who wins early, with the chances of SCOUT-042.
  - **S6** Given champions without a label, then a missing label is no reason, and no call rests on it.
- **Depends on:** SCOUT-042

### SCOUT-044 How we win, how we lose
- **Status:** draft · **Priority:** MVP · **Since:** CR-0038
- **Requirement:** WHILE two teams are chosen, THE SYSTEM SHALL name on SCR-facts three ways in which we win and three things that lose us the game.
- **Rationale:** The boss, 2026-12-31: "I need to see the win condition clearly … things we cannot let happen or we lose."
- **Scenarios:**
  - **S1** Given more champions with the label "scales" on our side, then the first way is to outscale; given more on theirs, then it is tempo; given as many, then one lane more.
  - **S2** Given our players, then the second way goes through the one with the best results and matchups against all five together, who is neither front line nor protector.
  - **S3** Given a lane that is winning, then it is the third way.
  - **S4** Given their best player by the same rule, then this one fed is the first thing that loses the game; from 4 points on with a better matchup it says "can 1v9".
  - **S5** Given our worst lane is losing, then losing it together with a second one is the second thing, with what one and two lost lanes are worth.
  - **S6** Given too little is known about a side, then its sentences are missing, and the page says so instead of guessing.
- **Depends on:** SCOUT-042

### SCOUT-045 What drakes and lanes are worth
- **Status:** draft · **Priority:** MVP · **Since:** CR-0038
- **Requirement:** THE SYSTEM SHALL show with the win condition how often games are won by the number of drakes and by the lanes won hard, who is likelier to get the first drake, who can carry alone, and what tempo and Baron ask for.
- **Rationale:** The boss, 2026-12-31: "Do we win through drake soul? … Probability of actually being able to get first 2 drakes … Do we have baron dps".
- **Scenarios:**
  - **S1** Given the lanes of bot, jungle and mid, then the first drake is ours, theirs or a coinflip, with how often such a forecast is right.
  - **S2** Given a likely lost first drake, then the page says from which one on to contest when we scale, and else what to trade it for.
  - **S3** Given each side, then its three strongest players are listed with champion, games, win rate and the points against the other five.
  - **S4** Given the damage for Baron, then it is named as a label, together with the note that the champions do not say who gets Baron.
- **Depends on:** SCOUT-042, SCOUT-044

### SCOUT-046 Worked out once and kept
- **Status:** draft · **Priority:** MVP · **Since:** CR-0038
- **Requirement:** THE SYSTEM SHALL keep on the PC what it has worked out for SCR-facts, and work it out again when new games, other champions or labels, or "Refresh" ask for it.
- **Rationale:** The boss, 2026-12-31: "pre calculate and store (always local) heavy calculations … add a refresh button … it should also be clearly shown if the remote team is loading or not".
- **Scenarios:**
  - **S1** Given two teams that were compared before, when they are chosen again, then the page is there at once, with the time at which it was worked out.
  - **S2** Given new games since then, then the page says how many, and "Refresh" takes them in.
  - **S3** Given a team that is being loaded, then its box says so with the share and the minutes that are left, the page says that it shows what is there so far, and follows by itself.
  - **S4** Given a shared database, then nothing of what was worked out goes there: every PC can work it out from the matches.

## MODIFIED

### SCOUT-028 What a team brings
- **Status:** draft · **Priority:** MVP · **Since:** CR-0019
- **Requirement:** THE SYSTEM SHALL show for each chosen team how many of its five players usually start fights, stand in front, catch someone, hit from afar, split push and protect a carry, with their names, in the part "Win condition".
- **Rationale:** The boss, 2026-12-29: "we have bad teamfight and need a split pusher".
- **Scenarios:**
  - **S1** Given a player with a quarter or more of the games in the role on champions that can do it, then the player counts.
  - **S2** Given a champion about which nothing is known, then its games count neither for nor against it.
  - **S3** Given two teams that differ by two players or more, then a sentence says what follows from it; else there is none.
  - **S4** Given the first start, without internet as well, then this part is there at once: what champions can do comes with the app, and what the source says later for a new patch or a new champion takes its place.
  - **S5** Given fewer than three players of a team with 10 games or more in their role on champions about which something is known (while the games are missing, the mastery stands in for them, A-127), then nothing follows from a difference to this team, a field without a player says "not known" instead of "nobody", and alone the page does not judge what the team brings or lacks.
  - **S6** Given only one team, then the page says above it what most of its players bring, what nobody brings, and which players have fewer than three known champions.

## REMOVED

### SCOUT-027 Where to play
- **Reason:** SCOUT-042 and SCOUT-043 say it with more than one number.
