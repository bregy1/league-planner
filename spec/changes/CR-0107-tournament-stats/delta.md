# Delta of CR-0107

## ADDED

### SCOUT-054 Tournament stats
- **Status:** approved · **Priority:** MVP · **Since:** CR-0107
- **Requirement:** THE SYSTEM SHALL show on SCR-facts, in the part "Tournament stats", how each chosen team plays, out of its stored games with a tournament code only.
- **Rationale:** The boss, 2027-01-02: "basically statistics for only tournaments".
- **Scenarios:**
  - **S1** Given two teams, then both stand beside each other in the order and colours of the page; given one team, or one hidden, then the other one stands alone over the whole width.
  - **S2** Given a game with a tournament code, when at least 4 players of the team, each with any of their accounts and substitutes too, were on one side, then it is a game of this team; ranked games, Clash and normal games never count.
  - **S3** Given a team without such a game, then one sentence says so and what to do: let the games of its players load. When no team shown has one, no box is there.
  - **S4** Given 100 tournament games, when the part is opened again, then its numbers are there in under 200 ms.
  - **S5** Given a new game, a changed team or new minutes of a game, then the numbers follow without a click.
  - **S6** Given a game that came from others in the shared team, then it counts like an own one; given one that was passed on before these numbers were part of it, then it counts for everything it says. What is passed on has the numbers and no names.

### SCOUT-055 In short: how a team plays
- **Status:** approved · **Priority:** MVP · **Since:** CR-0107
- **Requirement:** THE SYSTEM SHALL say for each team with 5 tournament games or more in one word each, with the numbers behind it, where it gets ahead, what it plays for, whether it splitpushes, whether it has a hypercarry and what it wins by.
- **Rationale:** The boss, 2027-01-02: "What lane they usually get ahead the most, Do they play drakes usually, or grubs, do they play splitpush, do they have hyper carry."
- **Scenarios:**
  - **S1** Given the numbers of SCOUT-056 to SCOUT-061, then "Gets ahead" names up to two lanes and "Plays for" up to two of drakes, grubs and herald, each with its mark; without a mark, drakes or grubs are named when their share is 15 points above the other one and at least half.
  - **S2** Given fewer than 5 tournament games, then no word is said; a note in yellow names the limit, and the numbers stand below.
  - **S3** Given a question to which the games give no clear answer, or about which fewer than 5 of them say something, then the row says exactly this, in a pale colour.
  - **S4** Given "Wins by", then it is "Scaling" when they win 30 points more of the games over 35 minutes than of those under 28 (3 of each at least); else "Comebacks" when they win 40% or more of 5 games in which they were behind at 15 minutes; else "The early lead" when they win 75% or more when ahead and 25% or less when behind (3 of each at least); else there is no clear pattern.

### SCOUT-056 Who gets ahead in lane
- **Status:** approved · **Priority:** MVP · **Since:** CR-0107
- **Requirement:** THE SYSTEM SHALL show for top, jungle, mid and bot in how many tournament games each team was ahead, even and behind at 15 minutes, and its gold against the opponent on average.
- **Rationale:** The boss, 2027-01-02: "What lane they usually get ahead the most".
- **Scenarios:**
  - **S1** Given the gold at 15 minutes, then a lane is ahead from 500 gold on, and bot from 1,000 on, with both players; up to 16 games are one square each, more are one bar, and the numbers always stand beside it.
  - **S2** Given a lane that is ahead in 60% or more of at least 5 games, then it is marked in the colour of the team.
  - **S3** Given a game without its minutes, or with a role that is missing or there twice, then it does not count in this lane, and counts everywhere else.
  - **S4** Given our team and one enemy, each with 5 tournament games or more, and a lane that is marked for one of both, then one sentence says what follows for us; else there is none. In a narrow window it stands below the numbers.
  - **S5** Given games whose minutes are missing, then the box says for each team for how many of its games the gold at 15 minutes is known.
  - **S6** Given such games and a key, then a button names their number and the time; a click loads them with one request each, can be stopped at any time, and the numbers follow.
  - **S7** Given no key, then nothing is asked from Riot, and the box says what is missing. Without the click nothing is loaded either.

### SCOUT-057 What they play for
- **Status:** approved · **Priority:** MVP · **Since:** CR-0107
- **Requirement:** THE SYSTEM SHALL show which share of the drakes, grubs, heralds, first turrets and Barons of its tournament games each team took.
- **Rationale:** The boss, 2027-01-02: "Do they play drakes usually, or grubs".
- **Scenarios:**
  - **S1** Given the games, then the share is of everything both teams took, with both numbers and a line at the half; of the turrets only the first one of each game counts.
  - **S2** Given a share of 60% or more of at least 5, in 5 games or more, then it is marked in the colour of the team.
  - **S3** Given our team and one enemy, each with 5 tournament games or more, and an objective of which the enemy takes 60% or more, or 40% or less, then one sentence says what follows for us.
  - **S4** Given a game that does not say who took what, then it is left out here.

### SCOUT-058 When they win
- **Status:** approved · **Priority:** MVP · **Since:** CR-0107
- **Requirement:** THE SYSTEM SHALL show how many of its tournament games each team won by the gold of the whole team at 15 minutes, by the length of the game, by what it got first and by the side.
- **Rationale:** The boss, 2027-01-02: "Can u recommend and add more useful facts?"
- **Scenarios:**
  - **S1** Given the gold of all five at 15 minutes, then a team is ahead from 1,000 on and behind from 1,000 less on; a game is short under 28 minutes and long from 35 on.
  - **S2** Given a record of fewer than 4 games, then it is pale, and never marked.
  - **S3** Given a record of 4 games or more of which 75% or more were won, for a team with 5 games or more, then it is marked.
  - **S4** Given our team and one enemy, each with 5 tournament games or more, when the enemy wins 60% or more with something (3 games at least) and 25% or less without it (4 at least), then a sentence says to take it; when it wins 60% or more of 5 games without it, then a sentence says that it is not their plan.
  - **S5** Given the first turret, the first Baron, the first drake and the first blood, then each row has the games won with it and those won without it.
  - **S6** Given blue and red, then each has its own record.

### SCOUT-059 Picks, bans and fights in tournaments
- **Status:** approved · **Priority:** MVP · **Since:** CR-0107
- **Requirement:** THE SYSTEM SHALL show for each team the champions it picked and banned most in its tournament games, those banned against it, and its kills, vision and number of different champions.
- **Rationale:** The boss, 2027-01-02: "Can u recommend and add more useful facts?"
- **Scenarios:**
  - **S1** Given the picks, then the five with the most games stand there, with how many of them were won.
  - **S2** Given the bans of both sides, then the five most frequent ones of each stand there, with the number of games of which the bans are known.
  - **S3** Given a game without any ban of a side, then it does not count there, and a ban that was not used is no champion; when the bans of no game are known, the list says so.
  - **S4** Given the fights, then the page shows on average the kills for and against, the kills of both teams a minute and the vision a minute of both.

### SCOUT-060 Splitpush
- **Status:** approved · **Priority:** MVP · **Since:** CR-0107
- **Requirement:** THE SYSTEM SHALL say whether somebody of a team splitpushes, from the late turrets that top, mid and bot took alone and from their share of the damage to turrets.
- **Rationale:** The boss, 2027-01-02: "do they play splitpush".
- **Scenarios:**
  - **S1** Given 5 games or more, then it is "yes" only when one of them took a late turret alone in 10 points more of the games than is usual and has 5 points more of the damage to turrets than is usual (A-447); more than 10 points below the usual is "rarely", everything else "as much as usual".
  - **S2** Given a game that does not say who took the turrets, then it is left out, and is no game without a splitpush.
  - **S3** Given the one who does it most, then the champions with which it happened stand there, with the games.

### SCOUT-061 Hypercarry
- **Status:** approved · **Priority:** MVP · **Since:** CR-0107
- **Requirement:** THE SYSTEM SHALL say whether a team plays around a hypercarry, and who it is.
- **Rationale:** The boss, 2027-01-02: "do they have hyper carry".
- **Scenarios:**
  - **S1** Given a game, then somebody is the carry when their champion has the label "hypercarry", or when they have 12 points more of the damage to champions than is usual in their role (A-447).
  - **S2** Given 5 games or more, then it is "yes" when one role is the carry in 60% of them or more, "sometimes" above 25%, else "none", and the champions stand there with games and wins.
  - **S3** Given a label that the player of the app changes (SCOUT-039), then the answer follows.

### SCOUT-062 What a champion can do
- **Status:** approved · **Priority:** MVP · **Since:** CR-0107
- **Requirement:** THE SYSTEM SHALL know of each champion whether it starts fights, stands in front, catches someone, hits from afar, split pushes, protects a carry and gets strong late.
- **Rationale:** The boss, 2026-12-29: "we have bad teamfight and need a split pusher". Until CR-0107 this was part of SCOUT-028; the plan of the ten champions, the synergies and the hypercarry rest on it.
- **Scenarios:**
  - **S1** Given the tags and ratings of the source, then each of these comes from a fixed rule on them.
  - **S2** Given a champion about which nothing is known, then it counts neither for nor against anything.
  - **S3** Given the first start, without internet as well, then it is there at once, because it comes with the app; what the source says later for a new patch or a new champion takes its place.
  - **S4** Given two answers of the source, then the one of the later patch counts.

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
  - **S9** Given the ten picks, then only they count and not what the players usually play; a lane is ahead when it is 1 point of win rate or more in front, by strength and matchup of the two picks and, with the results of the players (SCOUT-034), by how well each plays it, as long as the champion is known. A lane that is losing on the map (SCOUT-042) is never ahead here, so no plan and no reason rests on it.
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

### SCOUT-039 Change the labels of a champion
- **Status:** approved · **Priority:** MVP · **Since:** CR-0031
- **Requirement:** WHEN the player gives a champion a label or takes one away, THE SYSTEM SHALL store it and use it everywhere in place of what the source says.
- **Rationale:** The boss, 2026-12-31: "for labelling it in the app! Everyone can edit the list".
- **Scenarios:**
  - **S1** Given a label that was given by hand, then it is marked as changed, and one that was taken away stands apart, where it can be put back.
  - **S2** Given a new patch with other values from the source, then the changes by hand stay, and everything else follows the source.
  - **S3** Given changes by hand, when one is taken back, or all of them, then the value of the source is there again. For all it asks first.
  - **S4** Given a label that changes what a champion can do, when a draft or the tournament stats are opened, then the plan of the ten champions and the hypercarry of a team follow the change.
  - **S5** Given the app is closed and opened again, then the changes are still there.
  - **S6** Given labels of which a champion has exactly one, such as "Heavy CC", "Some CC" and "Low CC", when another one of them is given, then it takes the place of the one before. The one of the source can only be replaced, not taken away; one given by hand can, and then the one of the source is back.
- **Depends on:** SCOUT-026, SCOUT-061, SCOUT-062

### POOL-012 Bad at it
- **Status:** approved · **Priority:** MVP · **Since:** CR-0062
- **Requirement:** WHEN the player gives a champion the status "Bad at it", THE SYSTEM SHALL keep it in the pool with this label and never recommend it to the player.
- **Rationale:** The boss, 2026-12-31: "I just suck at it."
- **Scenarios:**
  - **S1** Given the choice in the row of a champion, then "Bad at it" stands beside Main, Playing, Learning and Parked; the champion then stands in a group of its own, after Playing.
  - **S2** Given such a champion on SCR-counter, then it stands below all others with the label, and is none of the three at the top, whatever its number says.
  - **S3** Given such a champion on SCR-blind, then it is never the named one nor one of the two behind it, and stands at the end of the list with the label.
  - **S4** Given such a champion, then it is none to rely on (POOL-003), and it is no idea for the learning plan.
  - **S5** Given the status is taken back, then everything is as before.
  - **S6** Given SCR-facts and SCR-synergies, then no remark names such a champion as mine to pick, to blind pick, to answer with or to bring in a pair; in lists of all champions of the team it stays, with the label.
  - **S7** Given a list of what we would bring on SCR-facts or SCR-synergies has nothing to show only because of such a champion, then the sentence in its place says so, and not that nobody plays or knows one.
- **Depends on:** POOL-004, CNTR-005, CNTR-017

### SET-018 Maths
- **Status:** approved · **Priority:** MVP · **Since:** CR-0046
- **Requirement:** THE SYSTEM SHALL explain on the page SCR-docs, in the section "Maths", how it works out the champion pool, counters, blind picks, the gaps in the pool, bans, the pick advice, lanes, synergies, strengths, the numbers of one game and the tournament stats, each with the question it answers, the formula in words, one worked example, and what the number does not know.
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

## REMOVED

### SCOUT-027 Where to play
- **Reason:** The boss, 2027-01-02: the part is "basically useless". Who gets ahead in lane is now counted in the tournament games (SCOUT-056); the matchups of the five lanes stand in the draft (SCOUT-042).

### SCOUT-028 What a team brings
- **Reason:** As above; SCOUT-055 to SCOUT-061 say how a team really plays. What the app knows about a champion stays and is now SCOUT-062, and the plan of the draft compares both sides itself (SCOUT-026.S5).
