# Delta CR-0018

## ADDED

### SET-013 Tables
- **Status:** approved · **Priority:** MVP · **Since:** CR-0018
- **Requirement:** THE SYSTEM SHALL let every table be sorted by each of its columns, and keep a long table at a fixed height in which it scrolls under its headings.
- **Rationale:** The boss, 2026-12-29: "when expanding tables, they should scroll and not expand all the way … all tables should be sortable, like each column".
- **Scenarios:**
  - **S1** Given any table, when a heading is chosen, then the table is sorted by it; chosen again, the other way round. Before that it stands in the order that its page describes.
  - **S2** Given a value that is missing, then its row stands last in both directions.
  - **S3** Given a table with more than about 15 rows, then the table scrolls inside, its headings stay visible, and what stands below it on the page can still be reached.
  - **S4** Given "Show all" at a table, then the rest is reached by scrolling inside it.
  - **S5** Given only the keyboard, then every table can be sorted and scrolled, and the sorted column and its direction can be told without colour.
- **Not for:** the tables of SCR-teams. Cards take their place (CR-0020).

### SET-014 Log file
- **Status:** approved · **Priority:** MVP · **Since:** CR-0018
- **Requirement:** WHEN something fails, THE SYSTEM SHALL write one line with the time, the place and the kind of the failure into a log file, and lead to its folder from SCR-settings.
- **Rationale:** The boss, 2026-12-29: "What makes sense to get the log file actually".
- **Scenarios:**
  - **S1** Given a failed request, then the log has a line with the time, the source and the reason, without the key, without a Riot ID and without an address that holds one of them.
  - **S2** Given "Open log folder" (`settings.log.open`), then the folder opens in the file manager.
  - **S3** Given a log of 1 MB, then the older half goes when the next line is written.

### CNTR-014 To a guide
- **Status:** approved · **Priority:** MVP · **Since:** CR-0018
- **Requirement:** WHILE an enemy is chosen on SCR-counter, THE SYSTEM SHALL offer for each answer the address of its guide at Skill Capped for the chosen role, to open in the browser or to copy.
- **Rationale:** The boss, 2026-12-29: "just create the url the user can copy and open himself".
- **Scenarios:**
  - **S1** Given Wukong in the jungle, then the address is `https://www.skill-capped.com/lol/guides/builds/monkeyking/jungle`.
  - **S2** Given "Open", then the browser of the player opens it; the app itself loads nothing from there.
  - **S3** Given "Copy", then the address is in the clipboard and the button says so.

### SCOUT-024 Captain
- **Status:** approved · **Priority:** MVP · **Since:** CR-0018
- **Requirement:** THE SYSTEM SHALL let one player of the own team be marked as captain, and show it wherever the own team is listed.
- **Rationale:** The boss, 2026-12-29: "A team needs to have a captain, just a formal selection".
- **Scenarios:**
  - **S1** Given a captain, when another player is chosen, then only the new one is.
  - **S2** Given the captain is removed from the team, then the team has none until one is chosen.

## MODIFIED

### CNTR-005 What do I play into this pick?
- **Status:** approved · **Priority:** MVP · **Since:** CR-0009
- **Requirement:** WHEN the player chooses an enemy champion on SCR-counter, THE SYSTEM SHALL list the champions of the pool with the chosen main role, the highest win rate to expect first, with the matchup, the own record in it, how well the player plays the champion, the own mark and the note.
- **Rationale:** J-04, "a pick within ten seconds that fits the player".
- **Scenarios:**
  - **S1** Given the role mid and "Zed", then all mid champions of the pool are listed and the three best also stand at the top.
  - **S2** Given two champions less than 2 points apart, then the page calls it a tie; the three at the top are compared with the best one.
  - **S3** Given no champion of the pool in this role, then `counter.nobody` leads to the champion pool.
  - **S4** Given the first visit, then the role is the one the player plays most; the role stays chosen while the app is open.
- **Depends on:** CNTR-004

### CNTR-006 Choose the enemy quickly
- **Status:** approved · **Priority:** MVP · **Since:** CR-0009
- **Requirement:** THE SYSTEM SHALL offer a search over all champions and the nine lane opponents met most in the chosen role as pictures, and show answers only once one is chosen.
- **Rationale:** Champion select leaves little time. The boss, 2026-12-28: "it is empty per default and lets select a champion"; 2026-12-29: "when opening other tab keep the last state, and add a proper clear button".
- **Scenarios:**
  - **S1** Given the search, when "ze" is typed and Enter pressed, then the first champion offered is chosen.
  - **S2** Given only the keyboard, then every step works, and a screen reader says the names of the pictures.
  - **S3** Given the first visit since the start of the app, then no enemy is chosen, and only the role, the search and the pictures are there.
  - **S4** Given an enemy is chosen, then its picture and name lead the page, with the role and "Choose another enemy" beside each other.
  - **S5** Given an enemy is chosen, when the player goes to another page and comes back, by whatever way, then the page is as it was left.
  - **S6** Given "Clear" (`counter.clear`), then the page is as on the first visit, with the role kept.

### SET-005 State of the sources
- **Status:** approved · **Priority:** MVP · **Since:** CR-0001
- **Requirement:** THE SYSTEM SHALL show on every page the game patch, the number of stored matches, and for each source in use its state and the time of its last successful answer.
- **Rationale:** The player must know how fresh the numbers are (design rule 7).
- **Scenarios:**
  - **S1** Given a successful update five minutes ago, when any page is open, then the status bar shows Riot as working with "5 min ago".
  - **S2** Given a source whose last request failed, when the status bar is shown, then it names the source as failing in text, not only by colour, and the reason and time can be read there.
  - **S3** Given a source that was never asked, then the status bar shows `source.never` instead of a time.
  - **S4** Given a source that failed and answers again, then its last error is gone from the page and the status bar.
  - **S5** Given Data Dragon failed, for instance with one picture, when the player presses "Update", then it is asked again at once instead of the next day.

### SCOUT-004 Change a team
- **Status:** approved · **Priority:** MVP · **Since:** CR-0011
- **Requirement:** THE SYSTEM SHALL let the player change every entry of a team at any time, and keep the games of the players that stay.
- **Rationale:** Line-ups change until the last evening.
- **Scenarios:**
  - **S1** Given a loaded team, when a player gets another role, then the comparison uses it at once and nothing is loaded again.
  - **S2** Given a loaded team, when a substitute is added, then only the games of the new player are loaded.
  - **S3** Given two players with the same role, then the one entered first is in the first line-up, and the other is the substitute.
  - **S4** Given an archived team, then it can be changed like any other.
  - **S5** Given a team opened for changes and nothing changed, when the player goes to another page and comes back, then the form is closed; with a change it is still open.

### MATCH-002 As many games as were played
- **Status:** approved · **Priority:** MVP · **Since:** CR-0015
- **Requirement:** WHEN the player adds a game, THE SYSTEM SHALL append it to the match and open it.
- **Rationale:** The boss: "The draft can be extended to as many matches as the user likes".
- **Scenarios:**
  - **S1** Given a game in which we picked first, when the next one is added, then they pick first in it; this can be changed.
  - **S2** Given a match with two games or more, then every game has its own way to remove it, on SCR-match and in the list on SCR-matches, which asks first and names the game; the games after it move up.

### MATCH-006 Match history
- **Status:** approved · **Priority:** MVP · **Since:** CR-0015
- **Requirement:** THE SYSTEM SHALL list all matches on SCR-matches, the newest first, each with date, opponent, league, score and the picks of every game.
- **Rationale:** The boss: "We want a match history here".
- **Scenarios:**
  - **S1** Given three matches, one of them next week, then that one stands first and says that it is still to come.
  - **S2** Given a click anywhere on a match, then it opens where it was left; a click on one of its games opens that game. What has a click of its own keeps it.
  - **S3** Given no match yet, then a sentence says what the page is for, above the form for a new one.
  - **S4** Given a game that was won, then its whole row is green and says "Won"; a lost one is red and says "Lost"; the head of a match that is decided has the colour of the match.
  - **S5** Given more than five matches, then the older ones are one line each with date, opponent and score, and open with a click.

### DRAFT-009 Enter a draft
- **Status:** approved · **Priority:** MVP · **Since:** CR-0015
- **Requirement:** WHEN the player enters a champion on SCR-match, THE SYSTEM SHALL put it into the next open place in the order of a tournament draft.
- **Rationale:** The boss, 2026-12-28: "while we do real draft we also draft in here"; 2026-12-29: "make it visually more clear which team is picking … first pick is first pick".
- **Scenarios:**
  - **S1** Given we pick first, then the order is: three bans each in turn beginning with us; our pick, two of theirs, two of ours, their pick; two bans each in turn beginning with them; their pick, two of ours, their last pick.
  - **S2** Given the page is open, when the player types "gna" and Enter, then Gnar stands in the place, and the field is ready for the next one.
  - **S3** Given a click on another place, then the next champion goes there, and afterwards the order goes on.
  - **S4** Given a champion that is banned, picked or gone, then it cannot be entered and is shown as gone.
  - **S5** Given "Undo", which stands beside whose turn it is, then the last entry is taken back; every single one can be taken back too.
  - **S6** Given a team bans nothing, then "No ban" goes on to the next place.
  - **S7** Given a draft, then the picks of each team stand in the order in which they were made: the first pick first, whatever its role, and none moves when another one is entered.
  - **S8** Given it is their turn, then their side, exactly one place in it and the line above say so in the colour of their side; the same for ours.
  - **S9** Given a game that was filled from Riot (MATCH-009), then its picks stand by role and without a number, because Riot does not tell the order.

### DRAFT-010 Roles by themselves
- **Status:** approved · **Priority:** MVP · **Since:** CR-0015
- **Requirement:** THE SYSTEM SHALL give every picked champion the role that fits best to what the players play, and name it with the player at the pick.
- **Rationale:** The boss: "The roles are autoassigned and of course can be changed"; 2026-12-29: "the ordering should not be role dependant".
- **Scenarios:**
  - **S1** Given they pick Jhin, Fiora, Pyke, Sylas and Lee Sin in this order, then each names the player who plays it and the role.
  - **S2** Given another role is chosen by hand, then it stays, and a champion that had this role takes the other one.
  - **S3** Given a champion whose role is less than 70% certain over all ways to give out the roles, then it says "role?"; the others do not.
  - **S4** Given champions nobody has played, then their roles stay as they are until something is entered or new numbers arrive.

### DRAFT-012 Advice for our pick
- **Status:** approved · **Priority:** MVP · **Since:** CR-0015
- **Requirement:** WHILE a role of ours is open, THE SYSTEM SHALL name the best champion of its player against exactly this enemy team, with how far it is ahead of the player's others.
- **Rationale:** The boss: "a very specific draft recommendation based on their and our team"; 2026-12-29: "opening it should bring natural language … only the important ones".
- **Scenarios:**
  - **S1** Given several open roles, then the one that is furthest ahead is shown large, and all stand in a list by role.
  - **S2** Given known champions less than 2 points behind the best, then they are named as equally good.
  - **S3** Given another pick or ban, then the advice follows at once (NFR-PERF-001).
  - **S4** Given an enemy with an open role plays the champion too, then the row says so.
  - **S5** Given "Why" and then "Numbers", then all parts are listed, one per enemy, and add up to the number.
  - **S6** Given "Why", then at most three short sentences say what counts most, the most important first, then what speaks against it; what counts less than one point is left out, and enemies are named only once they are picked.
  - **S7** Given the enemy of the same role has not picked yet, then "Why" says that it is a blind pick.

### DRAFT-015 What they probably take
- **Status:** approved · **Priority:** MVP · **Since:** CR-0015
- **Requirement:** THE SYSTEM SHALL show for each open role of theirs the most likely champions that are left, with their chance.
- **Rationale:** Most of the draft is played against champions that are not picked yet. The boss, 2026-12-29: "2% or 3% chances suck. Only display 10% or up … or show the most played".
- **Scenarios:**
  - **S1** Given Jax is gone, then the chances of the player's other champions rise, and all together with "something else" are 100%.
  - **S2** Given it is their turn to ban, then the page shows which of our champions we would miss most, each with the next best one of the same player.
  - **S3** Given champions with a chance under 10%, then they are not named, here and in the reasons of a pick; when none reaches it, the three most played ones stand there with their games and without a chance.
