# Delta of CR-0038

## ADDED

### SCOUT-042 Who wins which lane
- **Status:** approved · **Priority:** MVP · **Since:** CR-0038
- **Requirement:** WHILE a draft is open on SCR-match, THE SYSTEM SHALL show on a small map of the Rift how often each side wins top, jungle, mid and bot hard with the champions picked so far.
- **Rationale:** The boss, 2026-12-31: "The who wins which lane should be a live view visible on drafter. As a help!" and "draw like a very basic League Rift, just the lanes, and show the percentage for both sides".
- **Scenarios:**
  - **S1** Given a lane without all its champions, then it is grey and says "waiting", with the pictures of those that are there; without any it says "open".
  - **S2** Given both champions of a lane with 20 stored games or more in the role, then both chances to win it hard stand at their halves. From 9 points apart the call is hard winning or hard losing, from 4 on winning or losing, else even.
  - **S3** Given a champion with fewer games in the role, then the call is "too few games", and no chance is shown.
  - **S4** Given bot, then both champions of a side count together as one 2v2.
  - **S5** Given a call, then the line of the lane is coloured from our base up to where the lane stands, and in their colour from there on. The call says it in words as well.
  - **S6** Given a click on a call, then one line below the map says for this lane: volatile or not, who shoves until 10, who outscales. Without a click it is the lane completed last. This also holds while stored matches are still being counted.
  - **S7** Given 5 minions or more between the sides at 10 minutes, then the side with more shoves until 10; else nobody does.
  - **S8** Given two or more champions with the label "Snowball" in top, mid or bot, then the lane is volatile, and both chances rise to what was measured for such lanes, with the same difference between them. The jungle is never volatile. Where a page says "volatile", it says as well that this comes from the labels.
  - **S9** Given a pick is taken back or moved to another role, then the map follows.
  - **S10** Given a row of the advice whose lane would be complete with it, then the row says the call and both chances.
  - **S11** Given the first start with this version, then 32 champions have the label "Snowball" as a proposal; on SCR-labels it is given and taken away like every other label.
- **Depends on:** SCOUT-039, DRAFT-009, DRAFT-012

### SCOUT-043 Jungle gameplan
- **Status:** approved · **Priority:** MVP · **Since:** CR-0038
- **Requirement:** WHEN all ten champions are picked, THE SYSTEM SHALL list the three lanes in the order in which they are worth the jungler's time, each with a call and its reasons.
- **Rationale:** The boss, 2026-12-31: "for jungle and mid to know where to go for … 'counter gank or lose' for a volatile lane … jungler wants to gank the most secure and consistent gank".
- **Scenarios:**
  - **S1** Given a lane that is losing, and is volatile or has an enemy laner with hard CC, then the call is to countergank, and this counts most for the order.
  - **S2** Given two or more of these reasons, then the call is the first gank: they have prio, the lane is volatile, our laner has hard CC, our laner carries late.
  - **S3** Given we have prio and fewer than two reasons, then the call is to cover the lane instead of ganking.
  - **S4** Given nothing of it, or a lane that is losing without S1, then the lane is "only if free", so the plan never sends the jungler into a lane the map calls lost.
  - **S5** Given the two junglers, then one line says who is favoured early, and one who is likelier to get the first drake, from the lanes of bot, jungle and mid, or that it is a coinflip.
  - **S6** Given champions without a label, then a missing label is no reason, and no call rests on it. Given a lane with too few games, then its line says so.
- **Depends on:** SCOUT-042

### SCOUT-044 How we win, how we lose
- **Status:** approved · **Priority:** MVP · **Since:** CR-0038
- **Requirement:** WHEN all ten champions are picked, THE SYSTEM SHALL show in two boxes how we win and what loses us the game, each with a headline and at most three short points.
- **Rationale:** The boss, 2026-12-31: "Win condition is something which can be seen once all champs are picked, like fast and best infos needed for the match", and "things we cannot let happen or we lose".
- **Scenarios:**
  - **S1** Given a clear plan (SCOUT-026), then it is the headline of how we win. Without one it is to outscale when more champions with the label "scales" are on our side, tempo when more are on theirs, and one lane more when there are as many. Who outscales is a point in any case.
  - **S2** Given our players, then one point goes through the one with the best results and matchups against all five together, who is neither front line nor protector. The player's own results count, in the choice and in what is said, from 20 stored games on the champion in the role on; with fewer, only the champion's strength and the matchups count. It names what is true of this pick: these results, or the best matchups if no other pick has better ones, or else that it is best overall: patch strength plus matchups.
  - **S3** Given a lane that is winning, then it is named as our best lane.
  - **S4** Given their best player by the same rule, then this one fed is the headline of what loses the game; from 4 points on with a better matchup it says "can 1v9". Their record counts and is shown only from 20 games on; with fewer it says the champion and the other reason (best matchups, or best overall: patch strength plus matchups) instead.
  - **S5** Given our worst lane is losing, then a point says what is left of the win rate with two lanes more lost than won.
  - **S6** Given too little is known about a side, then its sentences are missing, and the page says so instead of guessing; it does not say that nobody can be named to play through when the plan itself names somebody.
  - **S7** Given a window of 1366 x 768, then both boxes, the map and the jungle gameplan are visible without scrolling.
  - **S8** Given the first drake is theirs in 61% of games, the clearest there is, then a point says as a condition what their third drake and the soul are worth. Otherwise drakes are no point.
  - **S9** Given they have a plan (SCOUT-026), then it is named before what stops it.
  - **S10** Given our plan is to protect the carry and more champions that scale are on their side, then the point about it does not contradict the plan: it says that they outscale us in spite of it.
  - **S11** Given a player with 20 stored games or more on the champion and less than 50% of them won, then they are named neither as the one we play through nor as the one who must not get fed; the next best by the same rule is. Given nobody is left on a side, then its sentences are missing as in S6, and the page says that nobody of that side has a winning record on the pick.
  - **S12** Given plan B is to play around or to protect the same player the point already goes through, then plan B is not repeated.
- **Depends on:** SCOUT-042

### SCOUT-047 Players in texts
- **Status:** approved · **Priority:** MVP · **Since:** CR-0038
- **Requirement:** WHEN a text on SCR-facts or SCR-match names a player, THE SYSTEM SHALL show the symbol of their lane before the name and open their profile in a tab with a click.
- **Rationale:** The boss, 2026-12-31: "In texts I like proper player references, so 'player1 gets fed, we lose', then I can click on player 1. Per default it should also have a small lane icon to the name."
- **Scenarios:**
  - **S1** Given a sentence with a player, then the name has the colour of the team, the symbol of the lane, and in words for a screen reader the name and the lane.
  - **S2** Given a click on the name, then the profile opens in a tab as in SCOUT-023, and the page keeps its place.
  - **S3** Given a sentence about a champion somebody plays, then the player is named with the champion behind it.
  - **S4** Given a player whose lane is not known, then the name stands without a symbol.
- **Depends on:** SCOUT-023, SCOUT-037

## MODIFIED

### SCOUT-026 Plan of the ten champions (was: "How we win with these ten")
- **Status:** approved · **Priority:** MVP · **Since:** CR-0019
- **Requirement:** WHEN all ten picks of a game are entered, THE SYSTEM SHALL work out for each side the plan of the table below for which the most signs hold, as the headline of the boxes of SCOUT-044, with at most three reasons, how to stop theirs, and what to do when ours fails.
- **Rationale:** The boss, 2026-12-31: "Win condition is something which can be seen once all champs are picked, like fast and best infos needed for the match". The boss, 2026-12-29: "try to figure out how we shall win", "natural language", "precise and only the important ones"; and after trying it: "i think this one is more with an already finished draft".
- **Scenarios:**
  - **S1** Given three of our picks start fights, one has a front line, and one of theirs starts fights, then the plan is to fight as five, and the reasons name these numbers.
  - **S2** Given two plans with as many signs, then the one that stands first in the table is the plan, and the other one is what to do when it fails, as one short point.
  - **S3** Given no plan of which all needed signs hold, then the headline is the one of SCOUT-044.S1, and no plan is named.
  - **S5** Given they lead by two players or more in something, then one of the three reasons is a warning about it.
  - **S8** Given any plan, then a note says that it is worked out from the ten champions, and is a start and no promise.
  - **S9** Given the ten picks, then only they count and not what the players usually play; a lane is ahead by strength and matchup of the two picks and, with the results of the players (SCOUT-034), by how well each plays it, as long as the champion is known. A lane that is losing on the map (SCOUT-042) is never ahead here, so no plan and no reason rests on it.
  - **S10** Given a role without a player, or an enemy whose games are not loaded, then the plan is named all the same, with the champion in the place of the name.
  - **S11** Given a pick that is taken back or put on another role, then the plan goes, or follows.

| Plan | Needed signs | More signs |
|---|---|---|
| Fight as five | 2 or more of ours start fights, and at least 1 more than of theirs; 1 or more of ours in front | they have nobody in front; nobody of theirs protects a carry; 3 or more of ours start fights |
| Protect the carry | our bot has a carry that gets strong late; 1 or more of ours protects; 1 or more in front | at most 1 of theirs starts fights; nobody of theirs catches; our bot is ahead |
| Catch one first | 2 or more of ours catch someone; nobody of theirs protects | they have nobody in front; 3 or more of ours catch |
| Wear them down | 2 or more of ours hit from afar; at most 1 of theirs starts fights | 3 or more of ours; 1 or more of ours protects |
| Side lane | one of ours split pushes, and this lane is ahead | at most 1 of theirs starts fights; nobody of theirs split pushes |
| Play around a lane | one lane is ahead by 2 points or more, and by 1 more than every other | our jungle is ahead as well |

## REMOVED

None.
