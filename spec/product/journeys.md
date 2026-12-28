# Journeys — League Team Planner

## J-01 First start to first combined statistic

- **Actor:** Player · **Priority:** MVP
- **Trigger:** The player opens the tool for the first time.
- **Steps:**
  1. Enters the data access key once; the tool checks it and says whether it works. [SET-001, SET-002]
  2. Adds an account by its Riot ID (name and tag); it appears as a box on the left. [ACC-001]
  3. Adds further accounts the same way. [ACC-001]
  4. Sees the matches arriving, newest first, and can already use what is there. [ACC-009]
  5. Sees one win rate, form and champion list over all accounts. [STAT-001, STAT-003 to STAT-005, STAT-011, STAT-020]
- **Outcome:** The player sees their real combined numbers for the first time.
- **What can go wrong:** wrong key, expired key, misspelled Riot ID, account without games, rate limit reached, no internet.

## J-02 Compare one account with all accounts

- **Actor:** Player · **Priority:** MVP
- **Trigger:** "Am I better on my second account?"
- **Steps:**
  1. Unticks accounts on the left, or clicks one name to see only that account. [ACC-004, ACC-005]
  2. Every number on the page changes immediately. [STAT-001, NFR-PERF-001]
  3. Narrows by period, queue and role, and looks at the matchups and the breakdown. [STAT-007, STAT-012, STAT-017]
- **Outcome:** The answer without opening a second website.
- **What can go wrong:** all accounts unticked, too few games left after filtering.

## J-03 Find out what I can really play and plan what to learn

- **Actor:** Player · **Priority:** MVP
- **Trigger:** Between games, or at the start of a season.
- **Steps:**
  1. Opens a champion and sees where it goes well and badly. [STAT-016 to STAT-019]
  2. Opens the champion pool; champions already played are loaded with games, mastery and estimate. [POOL-001, POOL-002, POOL-009]
  3. Gives each champion an own rating from 1 to 5. [POOL-005]
  4. Sees where the own rating and the results disagree. [POOL-006]
  5. Adds a champion to learn, with a goal in games and a short note. [POOL-007, POOL-008]
  6. Sees the progress grow with every game. [POOL-007]
- **Outcome:** A deliberate champion pool instead of a gut feeling.
- **What can go wrong:** too few games for an estimate, a champion never played before.

## J-04 Champion select: they picked this, what do I play?

- **Actor:** Player · **Priority:** MVP
- **Trigger:** The lane opponent is visible in champion select.
- **Steps:**
  1. Chooses the enemy champion. [CNTR-006]
  2. Sees the own pool ranked by matchup and by how well they play each champion, with both parts visible. [CNTR-005, CNTR-008]
  3. Reads the own note and record for this matchup. [CNTR-005, CNTR-010]
- **Outcome:** A pick within ten seconds that fits the player.
- **What can go wrong:** no data for a rare matchup, no champion in the pool for this role.

## J-05 Look at the current game

- **Actor:** Player · **Priority:** MVP
- **Trigger:** The game is loading, or a friend is in a game.
- **Steps:**
  1. Opens "Live game"; the tool finds the account that is playing. [LIVE]
  2. Sees both teams by lane with rank, champion experience and lane matchup. [LIVE]
  3. Sees the own note for the lane opponent. [LIVE] [CNTR]
- **Outcome:** Knows who is dangerous before minions spawn.
- **What can go wrong:** no account in a game, hidden player names, unsupported game mode, roles unclear.

## J-06 Create a team and bring the friends in

- **Actor:** Team owner, team member · **Priority:** later (v2)
- **Trigger:** The team decides to use the tool together.
- **Steps:**
  1. The owner makes an invite code for each friend and sends it to them. [TEAM]
  2. A friend pastes the code into the tool and joins. [TEAM]
  3. The friend chooses what to share; the champion pool appears for everyone. [TEAM]
- **Outcome:** Everyone sees who can play what.
- **What can go wrong:** mistyped or blocked code, friend without the tool, member leaves the team.

## J-09 Prepare a match day

- **Actor:** Team member · **Priority:** later (v2)
- **Trigger:** The next opponent in the Alpine League or Prime League is known, a day or two before the match.
- **Steps:**
  1. Enters the enemy team with the names of its players; the app loads their games. [SCOUT-001 to SCOUT-008]
  2. Compares both teams role by role: who plays what, how often and how well. [SCOUT-012]
  3. Sees which bans hurt most, such as the only champion of a player. [SCOUT-014, SCOUT-015]
  4. Sees which own champions are good against what they play; between the games of a series, marks what is gone. [SCOUT-016 to SCOUT-018, SCOUT-020]
  5. Creates the match and enters bans and picks while they happen; the app advises, and keeps the match with its result. [MATCH-001 to MATCH-006, DRAFT-009 to DRAFT-017]
- **Outcome:** The team goes into the draft with a list of bans and picks.
- **What can go wrong:** misspelled name, a second account nobody knows, too few games, substitutes.

## J-07 Draft a tournament match

- **Actor:** Team member · **Priority:** later (v2)
- **Trigger:** The draft of a tournament match starts.
- **Steps:**
  1. Enters the enemy picks and bans as they happen. [DRAFT]
  2. Chooses an open role and sees that player's champions ranked against the whole enemy team, with reasons. [DRAFT]
  3. Enters the own picks; the ranking for the remaining roles updates. [DRAFT]
- **Outcome:** A draft the team understands and can play.
- **What can go wrong:** no fitting champion in the pool, sparse data, champion already banned or used in an earlier game of the series.

## J-08 Understand a lost game

- **Actor:** Player · **Priority:** later (v3)
- **Trigger:** A lost game that the player wants to learn from.
- **Steps:**
  1. Opens a game and asks for a review; the tool shows the cost before it starts. [REVW]
  2. Reads the key moments with time stamps and one or two things to work on. [REVW]
- **Outcome:** One concrete thing to do better.
- **What can go wrong:** no AI access set up, a claim the data does not support.
