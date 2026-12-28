# Overview and draft (`DRAFT`)

What is worth knowing about the next match, and what do we do in the draft?

- **Journeys:** J-09 · **Screens:** SCR-facts, SCR-match · **NFRs:** NFR-PERF-001, NFR-OFFL-001, NFR-ACC-001, NFR-INTL-001 · **Mockup:** `../design/mockups/draft.html`

Terms and values as in `enemy-team-and-comparison.md`: share, few, own estimate, matchup, ban value, gone. **Left:** not gone. **Known champion** of a player: 10 games or more in the role, and left. Numbers of two players are never compared (ADR-0007): where champions of several players stand in one list, each counts against the average of its own player.

## Requirements

### DRAFT-001 Ask questions
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0014
- **Requirement:** THE SYSTEM SHALL show seven questions on SCR-match as a numbered list with a question mark each, in the order in which they come up in a draft, each with a short answer, and the full answer of the chosen one below it.
- **Rationale:** The boss, 2026-12-28: "instead of just seeing the overview i want ask questions like: What to draft botlane, how to counter this or that". And: "i like an ordered manner, so basically they stand out with a question mark icon and a list".
- **Scenarios:**
  - **S1** Given both teams loaded, then the questions are: what do we ban (SCOUT-015), what do we draft as a pair (DRAFT-002), how do we counter a champion (SCOUT-016, DRAFT-003), what do we pick first (DRAFT-004), where are they thin (DRAFT-005), what could they ban from us (DRAFT-006), what is left (DRAFT-007).
  - **S2** Given the first visit, then no question is open; the one opened last stays open while the app is open.
  - **S3** Given a pick, a ban or a substitute, then all short answers follow, and those about bans and first picks never contradict the advice above them.
  - **S4** Given no own team or no enemy team any more, or games that are still to come, then the short answer says what is missing.
  - **S5** Given they have picked, then the question how to counter it is about their last pick; before that, about the champion they take most likely; another one can be chosen, and counts until their next pick.
  - **S6** Given no public number for the matchup, or two answers that are equal as they are shown, then the short answer says so and names no single champion or pair.

### DRAFT-002 What do we draft as a pair?
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0014
- **Requirement:** THE SYSTEM SHALL list the pairs of known champions of two of our players against two chosen champions of their opponents, the highest total first.
- **Rationale:** The boss: "What to draft botlane".
- **Scenarios:**
  - **S1** Given bot and support, then own is the mean of both own estimates, lane the mean of both matchups, and the total is both together; pairs less than 2 points behind the best say "tie".
  - **S2** Given nothing chosen, then the pairs stand against the most played champions of the two opponents that are left; others of theirs can be chosen.
  - **S3** Given ranked games the two played together on one side with exactly this pair, then the row says how many of them were won, for example "19 of 31"; it changes no total.
  - **S4** Given jungle and mid or top and jungle, then the same is shown for these two.
  - **S5** Given the same champion for both players, or one of the two chosen opponents, then there is no such pair.

### DRAFT-003 Help from the other roles
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0014
- **Requirement:** WHEN the question is how to counter a champion, THE SYSTEM SHALL show the results of our players of the other roles in games with this champion on the other side.
- **Rationale:** A champion is not only answered in its lane. Public numbers exist for the same lane only, so own games are all there is.
- **Scenarios:**
  - **S1** Given 5 games or more of one of our champions against it, then the row says champion, player, role and for example "8 of 11 won"; those with fewer are not listed.
  - **S2** Given several, then the one who did best against the average of their own player stands first, and few games are pulled towards that average: (won + 10 × average) / (games + 10) − average.

### DRAFT-004 What do we pick first?
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0014
- **Requirement:** THE SYSTEM SHALL list our known champions by how far they are ahead before their opponents have picked (ADR-0009).
- **Rationale:** Whoever picks first shows it to the other team, so the pick must stand against everything they play.
- **Scenarios:**
  - **S1** Given a champion, then its value is that of the advice (DRAFT-012); the part of the player and that of the matchups are shown.
  - **S2** Given a champion with known matchups, then the worst one is named with its champion, and how many of them are hard (−2 or less); without any, the page says that nothing is known.
  - **S3** Given a role whose opponent has no games yet, then its champions are not in the list.

### DRAFT-005 Where are they thin?
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0014
- **Requirement:** THE SYSTEM SHALL show for each opponent the number of known champions, the share of the most played one, and the share of games we have a good answer to (matchup +1 or more).
- **Rationale:** One ban or one pick takes most away where somebody plays little else.
- **Scenarios:**
  - **S1** Given several opponents, then the one with the fewest known champions stands first; with the same number the one with the higher share.
  - **S2** Given an opponent with fewer than 30 games in the role, or none, then they stand after the others and the row says "few games", because little is known about them.
  - **S3** Given no known champion of ours in the role, or no known matchup, then nothing is said about our answers.

### DRAFT-006 What could they ban from us?
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0014
- **Requirement:** THE SYSTEM SHALL list our known champions by what a ban would take from us, each with the next best choice of the same player.
- **Rationale:** Plan B is practised before the match day, not found in the draft.
- **Scenarios:**
  - **S1** Given a known champion of ours, then the value is its chance × how far it is ahead of the player's others (ADR-0009).
  - **S2** Given a player without another known champion, then the row says that there is no plan B.

### DRAFT-007 What is left for the next game?
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0014
- **Requirement:** THE SYSTEM SHALL show for each role which known champions both players have left, and name the one of our players with the fewest.
- **Rationale:** The Alpine League plays best of three, fearless (A-75).
- **Scenarios:**
  - **S1** Given Jinx is gone, then neither side has Jinx left.
  - **S2** Given a player of ours without a game in the role, then they have none left, and count as the one with the fewest.

### DRAFT-008 Facts to read
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0014
- **Requirement:** THE SYSTEM SHALL list on SCR-facts what stands out about the chosen enemy team and the own one, the most useful first, each with what it means; players are written with their role, such as "Granitkopf (Top)".
- **Rationale:** The boss, 2026-12-28: "a general fact list i can just read through"; "use also the assumed role".
- **Scenarios:**
  - **S1** Given the facts of the table below, then exactly those that hold are listed. Of the players with one champion, those whose champion is worth a ban come first, then the higher share.
  - **S2** Given a role set by hand, then this one is written; else the one the app has found (SCOUT-011).
  - **S3** Given a click on a fact, then the details of the player it is about open with its champion (SCOUT-023), also those of a substitute. Of two players it is the one who plays the champion that is named. "Both teams play it" is about nobody alone and leads nowhere.
  - **S4** Given no games of the enemy yet, no own team, or nothing that stands out, then the page says which of these it is.
  - **S5** Given a draft with bans and picks, then the facts do not change: they are about the match, not about one game.
  - **S7** Given a fact, then its colour and a word for screen readers say whether it is about them, about us or about both, and it claims no more than its numbers: "probably worth a ban" is not "worth a ban" (SCOUT-015).

The games of a player are **complete** when Riot was asked for all accounts of the player and none is to come.

| Fact | About | Holds when |
|---|---|---|
| Plays one champion | them | half of the games in the role or more, with 30 games or more |
| Has just started a champion | them | new as in SCOUT-012, and 20 games or more in the role before the last 14 days |
| Hardly known | them | complete, and fewer than 30 games in this season and the last one; also a substitute |
| Plays another role | them | complete, 30 games or more in all, fewer than 30 in the role, and more in another one |
| We have no good answer | both | 30% of the games or more on a champion against which all our known champions are 2 points or more behind; each such champion |
| Two play together | them | 10 games or more on one side in the last 30 days; the two pairs with the most |
| We depend on a champion | us | first in DRAFT-006, with 35% of the games or more |
| Our practised pair | us | 10 games or more with one pair of champions, 55% won or more; the one with the highest (won + 10) / (games + 20) |
| Wins much with a champion | them | 20 games or more, 58% won or more, under half of the games; the most played one |
| Has not played | them | complete, no ranked game for 21 days or more, and Riot was asked within the last 24 hours |
| Plays many champions | them | 6 known champions or more, none over 30% |
| Lost or won most of the last 10 | them | 8 or more of them, all in the last 14 days |
| Our safe champion | us | good (+2 or more) against 3 or more and at least half of what the opponent plays, and above 0 in DRAFT-004; the best of each role |
| Both teams play it | both | known on both sides |
| The substitute | them | 20 games or more in the role |
| Early or late | them | 20 games or more under and over 25 minutes, and win rates further apart than twice the standard error |

## Requirements of the draft tool

Mockup: `../design/mockups/matches.html`. Values and terms as in ADR-0009: value, ahead by, chance, known.

### DRAFT-009 Enter a draft
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0015
- **Requirement:** WHEN the player enters a champion on SCR-match, THE SYSTEM SHALL put it into the next open place in the order of a tournament draft.
- **Rationale:** The boss, 2026-12-28: "while we do real draft we also draft in here".
- **Scenarios:**
  - **S1** Given we pick first, then the order is: three bans each in turn beginning with us; our pick, two of theirs, two of ours, their pick; two bans each in turn beginning with them; their pick, two of ours, their last pick.
  - **S2** Given the page is open, when the player types "gna" and Enter, then Gnar stands in the place, and the field is ready for the next one.
  - **S3** Given a click on another place, then the next champion goes there, and afterwards the order goes on.
  - **S4** Given a champion that is banned, picked or gone, then it cannot be entered and is shown as gone.
  - **S5** Given "Undo", then the last entry is taken back; every single one can be taken back too.
  - **S6** Given a team bans nothing, then "No ban" goes on to the next place.

### DRAFT-010 Roles by themselves
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0015
- **Requirement:** THE SYSTEM SHALL give every picked champion the role that fits best to what the players play.
- **Rationale:** The boss: "The roles are autoassigned and of course can be changed".
- **Scenarios:**
  - **S1** Given they pick Jhin, Fiora, Pyke, Sylas and Lee Sin in this order, then each stands with the player who plays it.
  - **S2** Given another role is chosen by hand, then it stays, and a champion that had this role takes the other one.
  - **S3** Given a champion whose role is less than 70% certain over all ways to give out the roles, then it says "role?"; the others do not.
  - **S4** Given champions nobody has played, then their places stay as they are until something is entered or new numbers arrive.

### DRAFT-011 Fearless
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0015
- **Requirement:** WHILE fearless is on, THE SYSTEM SHALL treat every champion picked in an earlier game of the match, by either team, as gone.
- **Rationale:** The boss: "The draft is fearless per default but can be disabled".
- **Scenarios:**
  - **S1** Given a new match, then fearless is on; it can be switched off at any time.
  - **S2** Given a champion that was banned in game 1 and not picked, then it is free in game 2.

### DRAFT-012 Advice for our pick
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0015
- **Requirement:** WHILE a role of ours is open, THE SYSTEM SHALL name the best champion of its player against exactly this enemy team, with how far it is ahead of the player's others.
- **Rationale:** The boss: "a very specific draft recommendation based on their and our team".
- **Scenarios:**
  - **S1** Given several open roles, then the one that is furthest ahead is shown large, and all stand in a list by role.
  - **S2** Given known champions less than 2 points behind the best, then they are named as equally good.
  - **S3** Given another pick or ban, then the advice follows at once (NFR-PERF-001).
  - **S4** Given an enemy with an open role plays the champion too, then the row says so.
  - **S5** Given "Why", then all parts are listed, one per enemy, and add up to the number.

### DRAFT-013 No advice instead of bad advice
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0015
- **Requirement:** IF the best known champion of a role is not ahead by 2 points or more, THEN THE SYSTEM SHALL say that it is too close to call and name the closest ones without a number.
- **Rationale:** The boss: "we prefer no recommendation instead of a bad one".
- **Scenarios:**
  - **S1** Given a champion with 8 games and 40,000 mastery points that would be far ahead, then it is not advised.
  - **S2** Given only one known champion is left, then the row says that.
  - **S3** Given no games, or no public numbers for the lane of the advised champion, then the row says what is missing.
  - **S4** Given a known champion that is further ahead of its others than the best one, because it is played much more, then it is not advised in its place.

### DRAFT-014 Advice for our ban
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0015
- **Requirement:** WHILE it is our turn to ban, THE SYSTEM SHALL list the champions whose loss costs them most, times how likely they take them.
- **Rationale:** A ban only helps if they would have taken the champion and have nothing as good.
- **Scenarios:**
  - **S1** Given none reaches 2 points, then the page says that no ban stands out.
  - **S2** Given they have picked a role, then its champions are not suggested any more.
  - **S3** Given a champion that is also the advice for one of our open roles, or as good as it, then the row says that we want it too, because a ban takes it from both teams.

### DRAFT-015 What they probably take
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0015
- **Requirement:** THE SYSTEM SHALL show for each open role of theirs the most likely champions that are left, with their chance.
- **Rationale:** Most of the draft is played against champions that are not picked yet.
- **Scenarios:**
  - **S1** Given Jax is gone, then the chances of the player's other champions rise, and all together with "something else" are 100%.
  - **S2** Given it is their turn to ban, then the page shows which of our champions we would miss most, each with the next best one of the same player.

### DRAFT-016 Kind of damage
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0015
- **Requirement:** WHEN a team has two picks or more, THE SYSTEM SHALL show how much of its damage is physical and how much magic.
- **Rationale:** Against one kind of damage the other team needs only one kind of armour.
- **Scenarios:**
  - **S1** Given 80% or more of one kind, then the page says so in words; it changes no advice.

### DRAFT-017 Write down what we decided
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0015
- **Requirement:** WHEN the player writes an answer to a question of DRAFT-001, THE SYSTEM SHALL keep it with this game and tick the question.
- **Rationale:** The boss: "we can answer what we want or dont have to".
- **Scenarios:**
  - **S1** Given a text under "What do we ban?", then the question has a tick in place of the question mark, and the text stands under it, also after a restart.
  - **S2** Given the text is emptied, then the question mark is back.

## Out of scope

- A timer, and reading the draft out of the League client.
- Which champions fit together in general: no source we use says it for pairs; own games together are shown.
- A prediction who wins.
