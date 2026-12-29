# Delta CR-0019

## ADDED

### SCOUT-025 One team or two
- **Status:** approved · **Priority:** MVP · **Since:** CR-0019
- **Requirement:** THE SYSTEM SHALL let the player choose on SCR-facts one team, and a second one to compare it with.
- **Rationale:** The boss, 2026-12-29: "I like to first select teams again. Per default just my own team is selected … 2 teams as maximum, and compare them always".
- **Scenarios:**
  - **S1** Given the first visit since the start of the app, then the own team is chosen and no second one; the team of the next match is offered as the second one.
  - **S2** Given two teams, then either can be changed to any other team and the second one removed; the choice stays while the app is open.
  - **S3** Given the own team is one of the two, then it always stands first, left or on top, and is called "we" in every sentence; of two enemy teams the first chosen one stands first, and both are called by their names.
  - **S4** Given "Overview" at a team on SCR-teams or at a match, then the page opens with the own team and this one.
  - **S5** Given no own team, then the page leads to entering it, and other teams can be chosen all the same.

### SCOUT-026 How we win
- **Status:** approved · **Priority:** MVP · **Since:** CR-0019
- **Requirement:** WHILE two teams are chosen, THE SYSTEM SHALL name the plan of the table below for which the most signs hold as one sentence with at most three reasons, the plan of the other team with how to stop it, and what to do when the first plan fails.
- **Rationale:** The boss, 2026-12-29: "try to figure out how we shall win", "natural language", "precise and only the important ones".
- **Scenarios:**
  - **S1** Given three of ours usually start fights, one has a front line, and one of theirs starts fights, then the plan is to fight as five, and the reasons name these numbers.
  - **S2** Given two plans with as many signs, then the one that stands first in the table is the plan, and the other one is what to do when it fails.
  - **S3** Given no plan of which all needed signs hold, then the page says that there is no clear plan and what comes closest to one: the plan with the fewest missing signs. A plan that nobody of the team can do, or of which no needed sign holds, is not close; without any other the page says that no plan stands out.
  - **S4** Given fewer than three players of a team with 10 games or more in their role on champions about which something is known, then the page says that too little is known, and names no plan.
  - **S5** Given they lead by two players or more in something, then one of the three reasons is a warning about it.
  - **S6** Given an enemy who plays one champion (DRAFT-008), then the plan of the other team is this champion, and stopping it is the ban, with how the player does on the next best one.
  - **S7** Given only one team, then the page says instead what most of its players bring, what nobody brings, and which players have fewer than three known champions.
  - **S8** Given any plan, then a note says that it is worked out from the champions they play, and is a start and no promise.

| Plan | Needed signs | More signs |
|---|---|---|
| Fight as five | 2 or more of ours start fights, and at least 1 more than of theirs; 1 or more of ours in front | they have nobody in front; nobody of theirs protects a carry; 3 or more of ours start fights |
| Protect the carry | our bot plays carries that get strong late; 1 or more of ours protects; 1 or more in front | at most 1 of theirs starts fights; nobody of theirs catches; our bot is ahead |
| Catch one first | 2 or more of ours catch someone; nobody of theirs protects | they have nobody in front; 3 or more of ours catch |
| Wear them down | 2 or more of ours hit from afar; at most 1 of theirs starts fights | 3 or more of ours; 1 or more of ours protects |
| Side lane | one of ours split pushes, and this lane is ahead | at most 1 of theirs starts fights; nobody of theirs split pushes |
| Play around a lane | one lane is ahead by 2 points or more, and by 1 more than every other | our jungle is ahead as well |

### SCOUT-027 Where to play
- **Status:** approved · **Priority:** MVP · **Since:** CR-0019
- **Requirement:** WHILE two teams are chosen, THE SYSTEM SHALL show for each role how far the best known champion of one player is ahead of the best known champion of the other one, in points of win rate.
- **Rationale:** The boss, 2026-12-29: "We want to play into top since the champ counters the enemy team".
- **Scenarios:**
  - **S1** Given less than 1 point, then the lane says "even"; else who is ahead, and by how much. The number is about the two champions that are named: their own matchup, not what else the opponent may take.
  - **S2** Given the lane that is furthest ahead by 1 point or more, then it says "play here"; the one furthest behind by 1 point or more says "hold on here".
  - **S3** Given a role without a known champion on one side, then it says that too little is known, and shows no number.

### SCOUT-028 What a team brings
- **Status:** approved · **Priority:** MVP · **Since:** CR-0019
- **Requirement:** THE SYSTEM SHALL show for each chosen team how many of its five players usually start fights, stand in front, catch someone, hit from afar, split push and protect a carry, with their names.
- **Rationale:** The boss, 2026-12-29: "we have bad teamfight and need a split pusher".
- **Scenarios:**
  - **S1** Given a player with a quarter or more of the games in the role on champions that can do it, then the player counts.
  - **S2** Given a champion about which nothing is known, then its games count neither for nor against it.
  - **S3** Given two teams that differ by two players or more, then a sentence says what follows from it; else there is none.
  - **S4** Given the source cannot be reached and nothing is stored, then this part and the plan say so, and everything else works.
  - **S5** Given fewer than three players of a team with 10 games or more in their role on champions about which something is known (while the games are missing, the mastery stands in for them, A-127), then nothing follows from a difference to this team, a field without a player says "not known" instead of "nobody", and alone the page does not judge what the team brings or lacks.

### SCOUT-029 Champions they can play
- **Status:** approved · **Priority:** MVP · **Since:** CR-0019
- **Requirement:** THE SYSTEM SHALL list for each player of a chosen team the champions of the role that they play, the one we would pick first on top, with its value and whether it is safe as a first pick.
- **Rationale:** The boss, 2026-12-29: "show the champs and sort by what you would pick"; "Lot of champs are not blindpickable".
- **Scenarios:**
  - **S1** Given a second team, then the value is the one of DRAFT-012 before the draft: how well the player plays it, how strong it is, and its matchups against what the enemies probably take. Without one it leaves the matchups out.
  - **S2** Given champions with fewer than 10 games (and not known by mastery, DRAFT-013), then they stand after all others, say "few games" and have no value.
  - **S3** Given a known champion that is not 2 points or more behind any champion which the opponent of the role takes with 10% or more, then it says "safe first"; else "pick late". Without a second team or without a number it says neither.
  - **S4** Given a click on a champion, then at most three short sentences say why, among them the champion it loses to.
  - **S5** Given "Only safe as first pick", then only those are listed.
  - **S6** Given "What they can play", then the same is shown for the other team, seen from them.
  - **S7** Given more than eight champions, then the list scrolls inside.

### SCOUT-030 Pairs that work
- **Status:** approved · **Priority:** MVP · **Since:** CR-0019
- **Requirement:** THE SYSTEM SHALL list the pairs of champions that two of the five players of a chosen team played together in 10 games or more, with games and win rate, the best first.
- **Rationale:** The boss, 2026-12-29: "I like to get a view on the synergy … maybe that is gonna be hard to get right". Only what they really played, no general list.
- **Scenarios:**
  - **S1** Given pairs of the own team, then they are ordered by (won + 10) / (games + 20), at most six.
  - **S2** Given no pair with 10 games, then the part says so in one sentence.

## MODIFIED

### SCOUT-012 Ten players at a glance
- **Status:** approved · **Priority:** MVP · **Since:** CR-0011
- **Requirement:** THE SYSTEM SHALL show on SCR-facts, in the part "Players", for each role the players of the chosen teams with rank and number of games, and their champions in the role by share, each with games, win rate and mastery points.
- **Rationale:** The boss, 2026-12-28: "see what champs they play totally", "really compare the two teams".
- **Scenarios:**
  - **S1** Given 104 of 135 games in the role on Fiora, 63 won, then the row says 104 games and 61%.
  - **S2** Given more than six champions of a player, then the six most played are shown, and a button shows all.
  - **S3** Given two players of a role, then their ranks and games stand side by side, without a verdict who is better, and the page says that win rates are against players of their own rank.
  - **S4** Given a champion both teams play, one with fewer than 10 games, or a new one, then it is marked as such. New: 8 games or more in the last 14 days, at least 60% of all on it, and at least twice the share of the role it had in the games before; without any older game of the player nothing is new.
  - **S5** Given an enemy with 5 games or more in another role, then the most played champion there is named with that role.
  - **S6** Given two teams, then they stand in the order of SCOUT-025.S3.
  - **S7** Given a role without a player or a player without a game in it, then the column says so.
  - **S8** Given an archived team that was chosen on SCR-teams, then it is compared like any other.
  - **S9** Given a champion with half of the player's games in the role or more, and 20 games on it or 200,000 mastery points, then it carries the label "OTP" (A-99); not as long as only the mastery is shown (SCOUT-013).
  - **S10** Given 40 games or more, or 200,000 mastery points or more, then this number stands out.
  - **S11** Given "One-tricks", "Many games", "High mastery" or "Both teams play it", then the champions for which it holds stay bright and all others fade; the list of them scrolls and never pushes the players out of the window.
  - **S12** Given champions without a ranked game in any role and with 50,000 mastery points or more, then they stand after the played ones, the most points first, with their points and "no ranked games"; the first two are seen without "Show all" as well. Mastery does not tell the role, and the page says so.
  - **S13** Given the order "Mastery", then all champions of every player stand by mastery points, the most first; at the start the order is "Games".
  - **S14** Given a champion of S12, then it has no share, no win rate, no ban value and no part in any advice.

### SCOUT-023 Details of a player
- **Status:** approved · **Priority:** MVP · **Since:** CR-0015
- **Requirement:** WHEN the player clicks the name of a player anywhere in the area Team, or a champion of theirs on SCR-facts, THE SYSTEM SHALL open SCR-player with all champions of this player and the details of the chosen one.
- **Rationale:** The boss, 2026-12-28: "it opens and has a clear back button or optionally can be opened in a new tab which sticks around and can be closed manually only".
- **Scenarios:**
  - **S1** Given a click on a player, then their most played champion is chosen; given a click on a champion, then this one.
  - **S2** Given "Back" or the X at the head, then the page they came from is as it was left, and the keyboard is on what was clicked.
  - **S3** Given Ctrl and a click, the middle mouse button or "Keep open in a tab", then the player gets a tab above the pages of the area Team; it stays until it is closed by hand or the app is closed, also when another page is opened. While a tab is open, no entry of the sidebar is marked.
  - **S4** Given a champion, then the page shows games, share, win rate, how well the player plays it, mastery, games of the last 14 days and the last game; for an enemy also the ban value and our answers (SCOUT-016), for one of us how it stands against the opponent (SCOUT-017).
  - **S5** Given SCR-player, then its head has the colour of the team and says the name, the team and the role in large letters; a player of the own team looks different from one of another team also without colour.
  - **S6** Given champions as in SCOUT-012.S12, then they stand at the end of the list of the player, and the list can be sorted by mastery.
  - **S7** Given one of us, then there is one tab for this player, no matter against which enemy team it was opened, and it stays when that team is deleted.

### DRAFT-008 Facts to read
- **Status:** approved · **Priority:** MVP · **Since:** CR-0014
- **Requirement:** THE SYSTEM SHALL list on SCR-facts, in the part "Facts", what stands out about the chosen teams under the question of the draft it helps with, the most useful first, each with what it means; players are written with their role, such as "Granitkopf (Top)".
- **Rationale:** The boss, 2026-12-28: "a general fact list i can just read through"; "use also the assumed role".
- **Scenarios:**
  - **S1** Given the facts of the table below, then exactly those that hold are listed. Of the players with one champion, those whose champion is worth a ban come first, then the higher share.
  - **S2** Given a role set by hand, then this one is written; else the one the app has found (SCOUT-011).
  - **S3** Given a click on a fact, then the details of the player it is about open with its champion (SCOUT-023), also those of a substitute. Of two players it is the one who plays the champion that is named. "Both teams play it" is about nobody alone and leads nowhere.
  - **S4** Given no games of the enemy yet, no own team, or nothing that stands out, then the page says which of these it is.
  - **S5** Given a draft with bans and picks, then the facts do not change: they are about the match, not about one game.
  - **S7** Given a fact, then its colour and a word for screen readers say whether it is about them, about us or about both, and it claims no more than its numbers: "probably worth a ban" is not "worth a ban" (SCOUT-015).
  - **S8** Given the questions "What do we ban or take first?", "Where are they weak?", "What do we have to watch out for?" and "What can surprise us?", then every fact stands under the one named in the table, at most five each, and a question without a fact is left out. Of two enemy teams both get their turn.
  - **S9** Given only the own team, then the questions are "What can we count on?" and "What should we practise?".

"Count on" and "practise" are the questions of S9. With two teams the practised pair stands under "Pairs that work" (SCOUT-030).

The games of a player are **complete** when Riot was asked for all accounts of the player and none is to come.

| Fact | About | Question | Holds when |
|---|---|---|---|
| Plays one champion | them | ban | half of the games in the role or more, with 30 games or more |
| Has just started a champion | them | surprise | new as in SCOUT-012, and 20 games or more in the role before the last 14 days |
| Hardly known | them | surprise | complete, and fewer than 30 games in this season and the last one; also a substitute |
| Plays another role | them | surprise | complete, 30 games or more in all, fewer than 30 in the role, and more in another one |
| We have no good answer | both | ban | 30% of the games or more on a champion against which all our known champions are 2 points or more behind; each such champion |
| Two play together | them | watch | 10 games or more on one side in the last 30 days; the two pairs with the most |
| We depend on a champion | us | practise, and watch | first in DRAFT-006, with 35% of the games or more |
| Our practised pair | us | count on | 10 games or more with one pair of champions, 55% won or more; the one with the highest (won + 10) / (games + 20) |
| Wins much with a champion | them | ban | 20 games or more, 58% won or more, under half of the games; the most played one |
| Has not played | them | weak | complete, no ranked game for 21 days or more, and Riot was asked within the last 24 hours |
| Plays many champions | them | watch | 6 known champions or more, none over 30% |
| Lost or won most of the last 10 | them | lost: weak, won: watch | 8 or more of them, all in the last 14 days |
| Our safe champion | us | take first, and count on | good (+2 or more) against 3 or more and at least half of what the opponent plays, and above 0 in DRAFT-004; the best of each role |
| Both teams play it | both | take first | known on both sides |
| The substitute | them | surprise | 20 games or more in the role |
| Early or late | them | watch | 20 games or more under and over 25 minutes, and win rates further apart than twice the standard error |
