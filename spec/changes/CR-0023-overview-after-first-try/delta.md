# Delta CR-0023

## ADDED

### SCOUT-033 Loading is seen
- **Status:** approved · **Priority:** MVP · **Since:** CR-0023
- **Requirement:** WHILE games of a chosen team are still to come, THE SYSTEM SHALL show on SCR-facts below the teams a moving symbol, whose games are loaded, how many of them are there, how long it still takes, and why.
- **Rationale:** The boss, 2026-12-29: "make a proper loading icon, so it can clearly be seen it is loading. And write a bit clearer that this may take a while. Why does it take so long? Is it the math?"
- **Scenarios:**
  - **S1** Given 340 of 800 games of an enemy team, then a bar and the words say both numbers and about how many minutes are left, and a sentence says that Riot allows only so many questions, and that everything on the page works with what is there.
  - **S2** Given loading waits (SCOUT-007.S2), then the symbol stands still, and the reason stands in the place of the minutes.
  - **S3** Given everything is loaded, then the box is gone.
  - **S4** Given the PC is set to show less movement, then the symbol stands still, and the words say the same.

### SCOUT-034 With or without the own results
- **Status:** approved · **Priority:** MVP · **Since:** CR-0023
- **Requirement:** THE SYSTEM SHALL let the player choose on SCR-facts and in the draft of SCR-match whether the results of the players count in the values of champions.
- **Rationale:** The boss, 2026-12-29: "is it easily possible to include OR exclude own results? A checkbox there would also be nice. So its clear."
- **Scenarios:**
  - **S1** Given "Include the players' results" is off, then the value of a champion is only its strength in general and its matchups. Which champions a player knows, and how likely they are taken, still comes from the games.
  - **S2** Given it is changed, then it counts on both pages for both teams, until the app is closed; at the start it is on.
  - **S3** Given it is off, then the facts, the part "Players", and the ban values and answers on SCR-player do not change: they are about results. The bans in the draft follow the values of the champions, as in S1.
  - **S4** Given it is off, then no reason says how well somebody plays a champion.

## MODIFIED

### SCOUT-012 Ten players at a glance
- **Status:** approved · **Priority:** MVP · **Since:** CR-0011
- **Requirement:** THE SYSTEM SHALL show on SCR-facts, in the part "Players", the five roles with the players of the chosen teams, their rank and number of games and their most played champions in the role, or one role with all champions of both players side by side.
- **Rationale:** The boss, 2026-12-28: "see what champs they play totally", "really compare the two teams"; 2026-12-29: "make it so it is good comparable", "it should be more subtle"; 2026-12-30: "the whole screen is taken when shown more. Just make the inner champion list scrollable".
- **Scenarios:**
  - **S1** Given 104 of 135 games in the role on Fiora, 63 won, then the row says 104 games and 61%.
  - **S2** Given all five roles, then of each player the six most played champions are seen, all others by scrolling inside the list of this player, and the page keeps its size.
  - **S3** Given two players of a role, then their ranks and games stand side by side, without a verdict who is better, and the page says that win rates are against players of their own rank.
  - **S4** Given a champion both teams play, one with fewer than 10 games, or a new one, then it is marked as such. New: 8 games or more in the last 14 days, at least 60% of all on it, and at least twice the share of the role it had in the games before; without any older game of the player nothing is new.
  - **S5** Given an enemy with 5 games or more in another role, then the most played champion there is named with that role.
  - **S6** Given two teams, then they stand in the order of SCOUT-025.S3.
  - **S7** Given a role without a player or a player without a game in it, then the column says so.
  - **S8** Given an archived team that was chosen on SCR-teams, then it is compared like any other.
  - **S9** Given a champion with half of the player's games in the role or more, and 20 games on it or 200,000 mastery points, then it carries the label "OTP" (A-99); not as long as only the mastery is shown (SCOUT-013).
  - **S10** Given 40 games or more, or 200,000 mastery points or more, then this number stands out.
  - **S11** Given "One-tricks", "Many games", "High mastery" or "Both teams play it", then the champions for which it holds stay bright and all others fade; the list of them scrolls and never pushes the players out of the window.
  - **S12** Given champions without a ranked game in any role and with 50,000 mastery points or more, then they stand after the played ones, the most points first, with their points and "no ranked games". Mastery does not tell the role, and the page says so.
  - **S13** Given the order "Mastery", then all champions of every player stand by mastery points, the most first; at the start the order is "Games".
  - **S14** Given a champion of S12, then it has no share, no win rate, no ban value and no part in any advice.
  - **S15** Given a role is chosen, by its button or by its heading, then both players stand beside each other, each with one line for every champion: games, how much of all games that is as a bar, win rate and mastery, in columns below each other.
  - **S16** Given a champion both players of the chosen role play, then the pointer or the keyboard on one of the two lines makes the other one stand out too.
  - **S17** Given more lines than fit, then both lists scroll inside, and the names of the players stay.

### SCOUT-025 One team or two
- **Status:** approved · **Priority:** MVP · **Since:** CR-0019
- **Requirement:** THE SYSTEM SHALL let the player choose on SCR-facts one team, and a second one to compare it with.
- **Rationale:** The boss, 2026-12-29: "I like to first select teams again. Per default just my own team is selected … 2 teams as maximum, and compare them always"; 2026-12-30: "i just want to see the enemy, i just hide mine".
- **Scenarios:**
  - **S1** Given the first visit since the start of the app, then the own team is chosen and no second one; the team of the next match is offered as the second one.
  - **S2** Given two teams, then either can be changed to any other team and the second one removed; the choice stays while the app is open.
  - **S3** Given the own team is one of the two, then it always stands first, left or on top, and is called "we" in every sentence; of two enemy teams the first chosen one stands first, and both are called by their names.
  - **S4** Given "Overview" at a team on SCR-teams or at a match, then the page opens with the own team and this one.
  - **S5** Given no own team, then the page leads to entering it, and other teams can be chosen all the same.
  - **S6** Given no second team, any second team, or one with a long name, then the boxes of both teams keep their place, width and height.
  - **S7** Given two teams, when "Hide" is chosen at one of them, then the page is the one of the other team alone, and the hidden team stays in its box with "Show", which brings it back. Only one of the two can be hidden.

### SCOUT-026 How we win with these ten (was: "How we win")
- **Status:** approved · **Priority:** MVP · **Since:** CR-0019
- **Requirement:** WHEN all ten picks of a game are entered, THE SYSTEM SHALL name on SCR-match the plan of the table below for which the most signs hold as one sentence with at most three reasons, the plan of the other team with how to stop it, and what to do when the first plan fails.
- **Rationale:** The boss, 2026-12-29: "try to figure out how we shall win", "natural language", "precise and only the important ones"; and after trying it: "i think this one is more with an already finished draft".
- **Scenarios:**
  - **S1** Given three of our picks start fights, one has a front line, and one of theirs starts fights, then the plan is to fight as five, and the reasons name these numbers.
  - **S2** Given two plans with as many signs, then the one that stands first in the table is the plan, and the other one is what to do when it fails.
  - **S3** Given no plan of which all needed signs hold, then the page says that there is no clear plan and what comes closest to one: the plan with the fewest missing signs. A plan that nobody of the team can do, or of which no needed sign holds, is not close; without any other the page says that no plan stands out.
  - **S5** Given they lead by two players or more in something, then one of the three reasons is a warning about it.
  - **S8** Given any plan, then a note says that it is worked out from the ten champions, and is a start and no promise.
  - **S9** Given the ten picks, then only they count and not what the players usually play; a lane is ahead by strength and matchup of the two picks and, with the results of the players (SCOUT-034), by how well each plays it, as long as the champion is known.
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

### SCOUT-028 What a team brings
- **Status:** approved · **Priority:** MVP · **Since:** CR-0019
- **Requirement:** THE SYSTEM SHALL show for each chosen team how many of its five players usually start fights, stand in front, catch someone, hit from afar, split push and protect a carry, with their names.
- **Rationale:** The boss, 2026-12-29: "we have bad teamfight and need a split pusher".
- **Scenarios:**
  - **S1** Given a player with a quarter or more of the games in the role on champions that can do it, then the player counts.
  - **S2** Given a champion about which nothing is known, then its games count neither for nor against it.
  - **S3** Given two teams that differ by two players or more, then a sentence says what follows from it; else there is none.
  - **S4** Given the first start, without internet as well, then this part is there at once: what champions can do comes with the app, and what the source says later for a new patch or a new champion takes its place.
  - **S5** Given fewer than three players of a team with 10 games or more in their role on champions about which something is known (while the games are missing, the mastery stands in for them, A-127), then nothing follows from a difference to this team, a field without a player says "not known" instead of "nobody", and alone the page does not judge what the team brings or lacks.
  - **S6** Given only one team, then the page says above it what most of its players bring, what nobody brings, and which players have fewer than three known champions.
