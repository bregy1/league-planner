# Delta of CR-0038

## ADDED

### SCOUT-042 Who wins which lane
- **Status:** draft · **Priority:** MVP · **Since:** CR-0038
- **Requirement:** WHILE a draft is open on SCR-match, THE SYSTEM SHALL show on a small map of the Rift how often each side wins top, jungle, mid and bot hard with the champions picked so far.
- **Rationale:** The boss, 2026-12-31: "The who wins which lane should be a live view visible on drafter. As a help!" and "draw like a very basic League Rift, just the lanes, and show the percentage for both sides".
- **Scenarios:**
  - **S1** Given a lane without all its champions, then it is grey and says "waiting", with the pictures of those that are there; without any it says "open".
  - **S2** Given both champions of a lane with 20 stored games or more in the role, then both chances to win it hard stand at their halves. From 9 points apart the call is hard winning or hard losing, from 4 on winning or losing, else even.
  - **S3** Given a champion with fewer games in the role, then the call is "too few games", and no chance is shown.
  - **S4** Given bot, then both champions of a side count together as one 2v2.
  - **S5** Given a call, then the line of the lane is coloured from our base up to where the lane stands, and in their colour from there on. The call says it in words as well.
  - **S6** Given a click on a call, then one line below the map says for this lane: volatile or not, who shoves until 10, who outscales. Without a click it is the lane completed last.
  - **S7** Given 5 minions or more between the sides at 10 minutes, then the side with more shoves until 10; else nobody does.
  - **S8** Given two champions with the label "snowball" or "early all-in" in one lane, then it is volatile.
  - **S9** Given a pick is taken back or moved to another role, then the map follows.
  - **S10** Given a row of the advice whose lane would be complete with it, then the row says the call and both chances.
- **Depends on:** SCOUT-039, DRAFT-009, DRAFT-012

### SCOUT-043 Jungle gameplan
- **Status:** draft · **Priority:** MVP · **Since:** CR-0038
- **Requirement:** WHEN all ten champions are picked, THE SYSTEM SHALL list the three lanes in the order in which they are worth the jungler's time, each with a call and its reasons.
- **Rationale:** The boss, 2026-12-31: "for jungle and mid to know where to go for … 'counter gank or lose' for a volatile lane … jungler wants to gank the most secure and consistent gank".
- **Scenarios:**
  - **S1** Given a lane that is losing, and is volatile or has an enemy gank setup, then the call is to countergank, and this counts most for the order.
  - **S2** Given two or more of these reasons, then the call is the first gank: they have prio, the lane is volatile, our laner has hard CC, our laner carries late.
  - **S3** Given we have prio and fewer than two reasons, then the call is to cover the lane instead of ganking.
  - **S4** Given nothing of it, then the lane is "only if free".
  - **S5** Given the two junglers, then one line says who wins early, and one who is likelier to get the first drake, from the lanes of bot, jungle and mid, or that it is a coinflip.
  - **S6** Given champions without a label, then a missing label is no reason, and no call rests on it.
- **Depends on:** SCOUT-042

### SCOUT-044 How we win, how we lose
- **Status:** draft · **Priority:** MVP · **Since:** CR-0038
- **Requirement:** WHEN all ten champions are picked, THE SYSTEM SHALL show in two boxes how we win and what loses us the game, each with a headline and at most three short points.
- **Rationale:** The boss, 2026-12-31: "Win condition is something which can be seen once all champs are picked, like fast and best infos needed for the match", and "things we cannot let happen or we lose".
- **Scenarios:**
  - **S1** Given more champions with the label "scales" on our side, then the headline is to outscale; given more on theirs, then it is tempo; given as many, then one lane more.
  - **S2** Given our players, then one point goes through the one with the best results and matchups against all five together, who is neither front line nor protector.
  - **S3** Given a lane that is winning, then it is named as our best lane.
  - **S4** Given their best player by the same rule, then this one fed is the headline of what loses the game; from 4 points on with a better matchup it says "can 1v9".
  - **S5** Given our worst lane is losing, then losing it together with a second one is a point, with what is left of the win rate.
  - **S6** Given too little is known about a side, then its sentences are missing, and the page says so instead of guessing.
  - **S7** Given a window of 1366 x 768, then both boxes, the map and the jungle gameplan are visible without scrolling.
- **Depends on:** SCOUT-042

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

## MODIFIED

### SCOUT-026 [NEEDS DECISION: the full text follows when the preview is approved; the plan from what the champions can do stays as the headline where the labels say more than scaling, for example "Splitpush with …"]

## REMOVED

### SCOUT-027 Where to play
- **Reason:** SCOUT-042 and SCOUT-043 say it, in the draft instead of before it.
