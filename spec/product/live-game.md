# Live game (`LIVE`)

Who am I playing with and against, in the seconds before the minions spawn?

- **Journeys:** J-05 · **Screens:** SCR-live · **NFRs:** NFR-PRIV-001, NFR-SEC-001, NFR-OFFL-001, NFR-INTL-001 · **Decisions:** ADR-0003 · **Depends on:** ACC, CNTR, STAT

The boss, 2026-12-31: "once the game started, it shows an overview of all players, a small and fast one", with the OP.GG page and the live page of Porofessor for each player.

This is only the part **once the game runs**. Champion select inside the app is a feature of its own and waits for a decision (`notes/2027-01-01-to-decide.md`). Blind pick and Counter pick keep their pages. What the sources give is in `notes/2027-01-01-live-game-research.md`; nothing of it has been tried in a real game yet. Only Riot's service is asked; the running game on the PC as a second source waits for the same decision.

## Requirements

### LIVE-001 Find my game
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** WHILE SCR-live is open, THE SYSTEM SHALL ask Riot whether one of the ticked own accounts is in a game, and show that game by itself.
- **Rationale:** J-05 step 1. Nobody types anything during a loading screen.
- **Scenarios:**
  - **S1** Given the page is opened, then each ticked account is asked once at once, the one that played last first, and the first game found ends the search.
  - **S2** Given no game was found, then the page asks again every 30 seconds for 10 minutes, says so, and stops by itself; "Look again" starts anew.
  - **S3** Given the page is not open, then nothing is asked.
  - **S4** Given a game was found, then the other accounts are not asked any more, and the game is asked for again only every 2 minutes, to notice its end.
  - **S5** Given the game is over, then the page says so, keeps the overview until another page is opened, and offers "Update" for the new match and "Look for the next game".
  - **S6** Given the page was left while the game runs, then the overview is there at once on coming back, and Riot is asked whether it still runs; given it was over, then the search begins anew.
  - **S7** Given the key is replaced while a game is shown, then the game goes on, with the lanes as they were set, and what was still missing is asked for with the new key.
  - **S8** Given the account of the game that is shown is unticked or removed, then the game goes, and the accounts that are ticked are asked.
- **Depends on:** ACC-001

### LIVE-002 Both teams at a glance
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** THE SYSTEM SHALL show the ten players in five rows by lane, my team at the left and the enemy at the right, each with champion, name, rank with LP, win rate of the season, and mastery points on this champion.
- **Rationale:** J-05 step 2. Four questions for each player (rank, mastery, level, name), so it is complete within seconds.
- **Scenarios:**
  - **S1** Given a game was found, then the champions stand there at once, and rank and mastery fill in for each player as they come, my lane opponent first.
  - **S2** Given a key with the limits of a development key, then all ten players are complete within 5 seconds after the game was found.
  - **S3** Given a player who is unranked in the queue of this game, then the rank and the win rate of the other queue stand there with its name, or "Unranked".
  - **S4** Given my own row, then it stands out, and so does that of my lane opponent.
  - **S5** Given a window of 960 x 600, then all ten players and my lane are seen without scrolling.
  - **S6** Given Riot does not answer for a player, then what is missing says so, and it is asked for again after 10 seconds, up to three times, and after that with every look at the game.

### LIVE-003 Lanes are guessed, and can be corrected
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** THE SYSTEM SHALL put the players of each team in the lanes that fit their summoner spells and the play rates of their champions best, and let the player swap two of them.
- **Rationale:** Riot does not say who plays which lane while a game runs. Tested on 7,995 stored teams: the one with Smite was always the jungler; with play rates alone all five lanes were right in 86% of the teams, with the second summoner spell as well in 90%, and 96% of the single lanes were right. Of the wrong ones 4 in 10 had the "?".
- **Scenarios:**
  - **S1** Given exactly one player of a team has Smite, then this one is the jungler.
  - **S2** Given a player whose lane is less than 80% sure, then this lane is marked with "?".
  - **S3** Given two players are swapped by mouse or keyboard, then everything that depends on the lane follows, and it stays so for this game.

### LIVE-004 My lane
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** THE SYSTEM SHALL show above the two teams my matchup: the verdict and the points of CNTR-005, who wins the early lane, my record against this champion, and my note.
- **Rationale:** J-05 step 3.
- **Scenarios:**
  - **S1** Given a matchup with enough games, then it says in a few words what to do, such as "You win this lane. Play for prio." or "Lane loses. Give up early CS.": the matchup is easy or hard from 0.7 points on as on SCR-counter, and the lane is won or lost from 100 gold at 15 minutes on.
  - **S2** Given too few games, then it says "no numbers for this one", and my record and note are there all the same.
  - **S3** Given no note, then one can be written here; it is the same note as on SCR-counter (CNTR-010).
  - **S4** Given the matchup is activated, then SCR-counter opens with this enemy and this lane.
  - **S5** Given bot or support, then both enemies of the lane are there with my record and my note, and the numbers and the call are those against the one of my own role, because there are no public numbers across the two roles.
  - **S6** Given the lane of my opponent is not clear, then the call names whom it is about ("If it is Syndra: …"), and the other one is one click away, in the bot lane as well.
- **Depends on:** CNTR-005, CNTR-010, CNTR-019

### LIVE-005 What stands out
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** THE SYSTEM SHALL mark a player with at most two short labels when something is clearly unusual: one-trick, first time, smurf account, far above or below the rank of the game.
- **Rationale:** "Who is dangerous" in one look. Too many labels would say nothing.
- **Scenarios:**
  - **S1** Given half or more of the mastery points of a player on this champion and at least 100,000, then "one-trick".
  - **S2** Given fewer than 2,000 points on this champion, then "new to it"; it does not say "first time", because points of another account are not known.
  - **S3** Given the rules of the smurf label on SCR-facts, then the same label with the same limits.
  - **S4** Given nothing unusual, then no label.
  - **S5** Given at least five ranks known in the queue of this game, and a rank in it that is one full tier or more away from the middle one, then "above lobby" or "below lobby"; from Master on 100 LP count as much as a division.
  - **S6** Given more than two would fit, then the first two of this order are shown: smurf account, one-trick, above or below lobby, new to it.
  - **S7** Given my own row, then it says "You" in place of labels.

### LIVE-006 Links for each player and for all
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** THE SYSTEM SHALL offer for each player with a known name the OP.GG page and the live page of Porofessor, and once for the whole game "All at OP.GG" and "This game at Porofessor".
- **Rationale:** The boss, 2026-12-31: "just in case".
- **Scenarios:**
  - **S1** Given a link is chosen, then it opens in the browser, and the app reads nothing of that page.
  - **S2** Given no game was found, then "This game at Porofessor" is there for the ticked accounts all the same.
  - **S3** Given the game is over, then both links of each player stay.

### LIVE-007 Hidden names stay hidden
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** IF Riot gives no identity for a player, THEN THE SYSTEM SHALL show "Hidden" with the champion, without rank, mastery, label or link, and not try to find out who it is.
- **Rationale:** Riot's rules, and fair.
- **Scenarios:**
  - **S1** Given a player without an identity who has the champion and the lane of a player known from a team, then it says "Hidden" all the same, and nothing hints at it.
  - **S2** Given all nine others are hidden, then champions, lanes and "My lane" are there, and one line says why the rest is missing.
  - **S3** Given Riot hides me as well and nobody else, then the one without an identity is me, because the app asked for my own account; given several are hidden, then the teams are called blue and red, without "My lane".

### LIVE-008 Nothing is kept
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** THE SYSTEM SHALL keep the other nine players of a live game only in memory, until another game is found or the app closes.
- **Rationale:** NFR-PRIV-001. Nobody needs them afterwards; the finished match is loaded as always.
- **Scenarios:**
  - **S1** Given players who are known from one of the teams, then their row leads to their profile.
  - **S2** Given a game was shown, then nothing of the players who were not known before is in the data folder.

### LIVE-009 When there is nothing to show
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** IF no game can be shown, THEN THE SYSTEM SHALL say which reason it has, and what helps.
- **Rationale:** Riot finds no game for some queues and for some players with the streamer mode, and nobody can tell from the answer.
- **Scenarios:**
  - **S1** Given no game was found, then "No game found yet", that it appears about a minute after the loading screen began, and that Riot does not show every game.
  - **S2** Given a game of another mode, such as ARAM, then the players are in two lists without lanes and without "My lane", with their rank in Solo, and the head of the column says so.
  - **S3** Given no key, a key that is no longer valid, or no connection, then the page says which of them it is, and what helps.
  - **S4** Given an Arena game, then the page says that Riot does not tell who plays with whom, and offers the page at Porofessor.
  - **S5** Given no account, or none that is ticked, then the same hints as on the other pages.

## Out of scope

- Champion select, hovers and bans as they happen (own feature, to decide).
- Win chance of the game: ten ranks say little about it, and it would only tilt.
- The last games of all ten players: about 200 questions to Riot, so minutes instead of seconds.
- The running game on the PC as a second source (to decide).
