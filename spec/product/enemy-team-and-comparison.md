# Enemy team and comparison (`SCOUT`)

Who is the next opponent, what do they play, what is worth a ban, and what do we answer?

- **Journeys:** J-09 · **Screens:** SCR-teams, SCR-facts, SCR-player, SCR-match · **NFRs:** NFR-PERF-001, NFR-OFFL-001, NFR-PRIV-001, NFR-ACC-001, NFR-INTL-001 · **Mockup:** `../design/mockups/team.html`

**Games of a player** here: all loaded counted games of the current season over all accounts of the player; while these are fewer than 100, those of the last season as well. **In the role:** those of them in the role the player has in the team. **Share** of a champion: its games in the role out of all games in the role, without champions that are gone. **Few:** under 10 games on a champion, or under 30 games in the role of a player. All values are win rate points (ADR-0005, ADR-0007). "Own team" is the player and their team mates.

## Requirements

### SCOUT-001 Enter an enemy team
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0011
- **Requirement:** WHEN the player saves an enemy team with a name and at least one Riot ID, THE SYSTEM SHALL store it at once and show it on SCR-teams.
- **Rationale:** The boss, 2026-12-28: "add all summoner names a day or two earlier, and then just fetch".
- **Scenarios:**
  - **S1** Given a name and six Riot IDs, when the player saves, then the team stands in the list, also without a connection; the one with the next match comes first, those without a match after it, the newest first.
  - **S2** Given no name or no Riot ID, then nothing is saved, the field with the problem is named, and the input stays.
  - **S3** Given two Riot IDs of the same person, then they can be put together as accounts of one player.
  - **S4** Given a Riot ID entered twice in one team, then it is taken once.

### SCOUT-002 Take the Riot IDs from a pasted text
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0011
- **Requirement:** WHEN the player pastes Riot IDs or an OP.GG link for several players, THE SYSTEM SHALL fill the players from it without opening any page.
- **Rationale:** The match page of the Alpine League has such a link for each team (ADR-0006).
- **Scenarios:**
  - **S1** Given names with tags, one per line or separated by commas, then each becomes a player whose role comes from their games (SCOUT-011) until the player of the app chooses one.
  - **S2** Given a link with a list of players and a region, then its names and its region are taken over.
  - **S3** Given a part that is no Riot ID, then it is shown as not readable, and the others are taken.
  - **S4** Given lines copied from the lobby or a chat, such as "Granitkopf #EUW joined the lobby", "1. Lawine#EUW", "Top: Firn#EUW" or IDs separated by tabs, then only the Riot IDs are taken; a tag never has more than 5 characters.

### SCOUT-003 The own team
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0011
- **Requirement:** THE SYSTEM SHALL keep one own team, in which one player can be "me" and then stands for all accounts in the sidebar.
- **Rationale:** The team is the same for every comparison, and a new own account belongs to it by itself.
- **Scenarios:**
  - **S1** Given the own team with "me" as mid, when an account is added in the sidebar, then its games count for the mid player without any further input.
  - **S2** Given no own team yet, then SCR-teams and SCR-match lead to entering it, and the enemy team can already be looked at.
  - **S3** Given an account without a tick in the sidebar, then it counts for the team all the same.

### SCOUT-004 Change a team
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0011
- **Requirement:** THE SYSTEM SHALL let the player change every entry of a team at any time, and keep the games of the players that stay.
- **Rationale:** Line-ups change until the last evening.
- **Scenarios:**
  - **S1** Given a loaded team, when a player gets another role, then the comparison uses it at once and nothing is loaded again.
  - **S2** Given a loaded team, when a substitute is added, then only the games of the new player are loaded.
  - **S3** Given two players with the same role, then the one entered first is in the first line-up, and the other is the substitute.
  - **S4** Given an archived team, then it can be changed like any other.

### SCOUT-005 Riot ID not found
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0011
- **Requirement:** IF Riot does not know a Riot ID of a team, THEN THE SYSTEM SHALL say so at this player, with a field for the correct one.
- **Rationale:** Names are changed often, and pasted lists are old.
- **Scenarios:**
  - **S1** Given a wrong tag, then the other players load, and the player says `teams.notFound`; after the correction this player loads too.
  - **S2** Given no connection or a fault at Riot, then the player is not called "not found"; it is tried again later.
  - **S3** Given a correction to a Riot ID that is in this team already, then nothing is changed and the player says so.

### SCOUT-006 Load the players in the background
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0011
- **Requirement:** WHILE no own update is running, THE SYSTEM SHALL load rank, mastery and the newest 100 ranked games of the own team and of every enemy team without a match, or with one that has not passed.
- **Rationale:** ADR-0006. Own accounts come first, and Riot's limits are shared.
- **Scenarios:**
  - **S1** Given an own update, then no match of a team is asked for until it has ended; if one starts while a team loads, the team waits.
  - **S2** Given a new team, then rank and mastery of all players come before the first match.
  - **S3** Given several players, then the one with the fewest loaded games is next, with their newest match; the team with the next match comes first, and within it nobody gets more than 20 games before everybody has 20.
  - **S4** Given a player with two accounts, then the newest 100 matches of both together are loaded.
  - **S5** Given a match that is stored already, then it is not asked for again.
  - **S6** Given the app is closed while loading, then it goes on after the next start.
  - **S7** Given a match Riot does not deliver, then the next one is loaded; after three tries it is given up, without a try counting for an own account.
  - **S8** Given a team player who is one of the own accounts, then the own update loads them and nothing is loaded twice.

### SCOUT-007 Show how far it is
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0011
- **Requirement:** WHILE players of a team are being loaded, THE SYSTEM SHALL show on SCR-teams for each player how many games are loaded, and for the team the expected remaining time.
- **Rationale:** Loading takes minutes, so the player must see that it goes on and when it is done.
- **Scenarios:**
  - **S1** Given 40 of 100 games of a player, then the row says so.
  - **S2** Given an own update, no connection or an expired key, then the team says what it is waiting for, also when it is loaded and only new games are looked for.
  - **S3** Given a player with fewer than 30 games in the role after loading, then the row says "few games".

### SCOUT-008 Renew before the match
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0011
- **Requirement:** THE SYSTEM SHALL look for new games of a team once a day while SCOUT-006 loads it, and WHEN the player asks for it.
- **Rationale:** The last days before a match say most about what somebody practises.
- **Scenarios:**
  - **S1** Given a team looked at yesterday and a match tomorrow, when the app starts, then new games are loaded.
  - **S2** Given a team whose last match has passed, then nothing is loaded any more without a click.
  - **S3** Given "Renew", then every player is looked at again, also after an hour.
  - **S4** Given a player without new games since the last look, then only the list of their matches is asked for, not rank and mastery.

### SCOUT-009 Archive of past enemy teams
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0011
- **Requirement:** THE SYSTEM SHALL keep an enemy team with everything loaded for it until the player deletes it, and show it in an archive once its last match is more than 14 days ago.
- **Rationale:** The same opponent may come again, and the list shows only what matters now (boss, 2026-12-28).
- **Scenarios:**
  - **S1** Given its last match was 15 days ago, when the app is open or starts, then the team is in the archive and no longer in the list, and its accounts, ranks, mastery and games are still stored.
  - **S3** Given a match that an own account or a player of another team played as well, when a team is deleted, then the match stays, and nothing changes in the own numbers.
  - **S4** Given the player deletes a team, archived or not, then the app asks once and says what will be gone.
  - **S6** Given archived teams, then a button says how many there are and shows or hides them, the latest match first; without any, there is no button.
  - **S7** Given an archived team, when it is chosen, then its players, the comparison, "Change", "Renew" and "Delete" work as for any other team.
  - **S8** Given an archived team, when it gets a new match, then it is back in the list with its games, and only new ones are loaded.
  - **S9** Given a team that never had a match, then it stays in the list.

### SCOUT-010 Never mixed with the own numbers
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0011
- **Requirement:** THE SYSTEM SHALL leave accounts and games of other people out of everything outside the area "Team".
- **Rationale:** The most important rule of the storage (ADR-0006).
- **Scenarios:**
  - **S1** Given own accounts and any teams, then every page of the area "Solo", the sidebar and the number of stored matches are the same as without the teams, also after an own update and after the teams were deleted.
  - **S2** Given an opponent who already played on a new season's patch, then the season on the own pages does not change because of it.
  - **S3** Given a team player whose account is then added in the sidebar, then it becomes an own account and all its games are loaded (ACC-009).
  - **S4** Given an own account that is also in a team, when it is removed from the sidebar or the team is deleted, then the other one keeps its games. An account that was removed from the sidebar and is in a team stays an own one, so its new games count as stored matches (A-86).

### SCOUT-011 Roles from the games
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0011
- **Requirement:** WHILE no role was chosen for a player of a team, THE SYSTEM SHALL give them the role that fits their games best, so that each of the five roles is filled once, and mark it as suggested.
- **Rationale:** A pasted list does not say who plays what.
- **Scenarios:**
  - **S1** Given five players without a role, each with most games in another one, then each gets that role.
  - **S2** Given a role the player of the app chose, then it stays, whatever the games say, and is marked as chosen.
  - **S3** Given two players who mostly play support, one of them also top, and nobody else for top, then the second one is top.
  - **S4** Given seven players, then the five who fit best are the first line-up, and the others are substitutes in the role they play most.
  - **S5** Given no games yet, then there is no role, the row says that it follows after loading, and the comparison names the player as not placed yet.

### SCOUT-012 Ten players at a glance
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0011
- **Requirement:** THE SYSTEM SHALL show on SCR-facts for each role both players with rank and number of games, and their champions in the role by share, each with games, win rate and mastery points.
- **Rationale:** The boss, 2026-12-28: "see what champs they play totally", "really compare the two teams".
- **Scenarios:**
  - **S1** Given 104 of 135 games in the role on Fiora, 63 won, then the row says 104 games and 61%.
  - **S2** Given more than six champions of a player, then the six most played are shown, and a button shows all.
  - **S3** Given two players of a role, then their ranks and games stand side by side, without a verdict who is better, and the page says that win rates are against players of their own rank.
  - **S4** Given a champion both teams play, one with fewer than 10 games, or a new one, then it is marked as such. New: 8 games or more in the last 14 days, at least 60% of all on it, and at least twice the share of the role it had in the games before; without any older game of the player nothing is new.
  - **S5** Given an enemy with 5 games or more in another role, then the most played champion there is named with that role.
  - **S6** Given several enemy teams in the list, then the one with the next match is chosen, and another one can be.
  - **S7** Given a role without a player or a player without a game in it, then the column says so.
  - **S8** Given only archived teams, then the page asks for the next opponent; an archived team that was chosen on SCR-teams is compared like any other.
  - **S9** Given a champion with half of the player's games in the role or more, and 20 games on it or 200,000 mastery points, then it carries the label "OTP" (A-99); not as long as only the mastery is shown (SCOUT-013).
  - **S10** Given 40 games or more, or 200,000 mastery points or more, then this number stands out.
  - **S11** Given "One-tricks", "Many games", "High mastery" or "Both teams play it", then the champions for which it holds stay bright and all others fade.

### SCOUT-013 Something to see before the games are there
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0011
- **Requirement:** WHILE fewer than 20 games of a player are loaded and more are to come, THE SYSTEM SHALL show the champions of this player by mastery, without a ban value.
- **Rationale:** Mastery is there after one request, games take minutes.
- **Scenarios:**
  - **S1** Given only the mastery of an enemy, then the six champions with the most points are shown with their points, and the page says that games follow.
  - **S2** Given 20 loaded games, then the games are shown and the ban values appear.

### SCOUT-014 What a ban takes away
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0011
- **Requirement:** THE SYSTEM SHALL calculate for each champion of an enemy the ban value as share × (their estimate − our best answer, minus the same over their other champions weighted by games), as ADR-0007 describes.
- **Rationale:** Counting games alone would put a champion at the top that we answer well (ADR-0007).
- **Scenarios:**
  - **S1** Given the teams of the mockup, then Fiora has +8 with the parts +8.5 (better on it) and +1.3 (harder for us) and a range from +1 to +14, and Pyke +4 with a range from −3 to +11.
  - **S2** Given a player with a single champion, then the others count as one the player would have to learn.
  - **S3** Given no champion of ours with 10 games or more in the role, then the average of our player is the answer.
  - **S4** Given neither public numbers nor own games for a pair, then only the general strength of the enemy champion counts (0 when that is unknown too), and the page says that nothing is known about the pair.
  - **S5** Given a champion with fewer than 10 games, then it gets no value and is called "too few games".

### SCOUT-015 What is worth a ban
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0011
- **Requirement:** THE SYSTEM SHALL list the champions of the enemy line-up whose ban value is 2 or more, the highest first, each with its reason and how certain it is.
- **Rationale:** The boss, 2026-12-28: "what would make sense to ban, like one tricks and most played champs". Riot's rules ask for a choice with reasons, not an order.
- **Scenarios:**
  - **S1** Given a range completely above 0, then it says `comparison.worth`; else `comparison.probably`.
  - **S2** Given two values less than 2 points apart and one player with under 30 games, then that one stands second and says "few games".
  - **S3** Given a champion with 35% share or more that is not listed, then it is named with the reason, such as a good answer of ours.
  - **S4** Given nothing with 2 or more, then the page says that no ban stands out.
  - **S5** Given a champion that two enemies play in their roles, then it is listed once with both names and the values of both together, and the details name the other one.
  - **S6** Given a champion with less than a quarter of the player's games, then it says at most `comparison.probably`.

### SCOUT-016 Details of an enemy champion
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0011
- **Requirement:** WHEN the player chooses a champion of an enemy, THE SYSTEM SHALL show the parts of its ban value, the answers of our player in this role with their parts, and the record of the enemy on it.
- **Rationale:** The boss, 2026-12-28: "also possible counters".
- **Scenarios:**
  - **S1** Given Gnar with an estimate of 54.1 and a matchup of +1.2, then the total is 55.3, and it stands first as "best"; answers less than 2 points behind say "tie".
  - **S2** Given an answer with fewer than 10 games, then it stands after the others and says "few games".
  - **S3** Given the record, then games, win rate, games in the last 14 days, last played and mastery are shown, and the accounts of the player with their ranks.
  - **S4** Given the question how to counter a champion before one was chosen, or asked again after the chosen one is gone, then it is about the most valuable ban.

### SCOUT-017 Details of an own champion
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0011
- **Requirement:** WHEN the player chooses a champion of the own team, THE SYSTEM SHALL show how it stands against each champion of the lane opponent.
- **Rationale:** The other direction of the same question: which of our champions is safe to pick?
- **Scenarios:**
  - **S1** Given Gnar against four champions with matchups of +3.4, +2.3, +2.3 and +1.2, then the page says "good against 3 of 4" and lists them with matchup and total.

### SCOUT-018 Champions that are gone
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0011
- **Requirement:** WHILE a game of a match is open, THE SYSTEM SHALL calculate everything on SCR-match without the champions that are banned, picked or gone from an earlier game.
- **Rationale:** In a fearless series a champion picked once is gone for the following games. Bans count for one game.
- **Scenarios:**
  - **S1** Given Fiora is gone, then it stays visible as gone, Jax has 55% of the remaining games, and Fiora is no answer and no ban.
  - **S2** Given an entry of the draft is taken back, then everything is as before.

### SCOUT-019 They picked …
- **Status:** deprecated · **Priority:** MVP · **Since:** CR-0011
- **Removed:** CR-0015 — replaced by the entry of the draft (DRAFT-009).
- **Requirement:** WHEN the player types the beginning of a champion's name into "They picked" on SCR-comparison, THE SYSTEM SHALL choose that champion on the board.
- **Rationale:** In the draft there are seconds, not minutes.
- **Scenarios:**
  - **S1** Given "lee" and Enter, then Lee Sin of the enemy is chosen and its answers are shown.
  - **S2** Given a champion that neither team shows, then the page says "not on the board".
  - **S3** Given a champion that several players on the board play, then the list names all of them, and Enter chooses the enemy who plays it most.

### SCOUT-020 Play with the substitute
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0011
- **Requirement:** WHEN the player chooses a substitute for a role on SCR-facts or SCR-match, THE SYSTEM SHALL calculate with this player.
- **Rationale:** Teams of both leagues have stand-ins.
- **Scenarios:**
  - **S1** Given Murmel for Lawine in the jungle, then the board, the bans and the answers use Murmel's champions.
  - **S2** Given a substitute of the own team, then the answers are those of the substitute.
  - **S3** Given a choice made in a match, then it is kept with this match.

### SCOUT-021 Two areas in the sidebar
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0011
- **Requirement:** THE SYSTEM SHALL offer a switch between the areas "Solo" and "Team" at the top of the sidebar, each with its own pages.
- **Rationale:** `../design/direction.md`, rule 2.
- **Scenarios:**
  - **S1** Given the area "Solo" on the page Statistics, when the player switches to "Team" and back, then Statistics is open again.
  - **S2** Given the area "Team", then the accounts of the sidebar are not shown, because they do not filter anything there.

### SCOUT-022 Load the whole season
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0013
- **Requirement:** WHEN the player asks for all games of a team, THE SYSTEM SHALL load every ranked game of the season of its players.
- **Rationale:** The newest 100 games are there quickly and are a start; the whole season shows what somebody really plays.
- **Depends on:** SCOUT-006, SCOUT-007
- **Scenarios:**
  - **S1** Given a team with its newest 100 games loaded, when the player clicks "Load all", then the rest of the season follows for every player, the newest first, a stored match is not asked for again, a row says for example "140 of 812 games", and the button says "Whole season" from then on.
  - **S2** Given several teams, then every player of all of them gets the newest 100 games before the rest of a season goes on.
  - **S3** Given a player with fewer than 100 games this season over all accounts, then the games of the last season are loaded and counted as well; with 100 or more, only this season counts.
  - **S4** Given a team with its whole season loaded, then new games are added every day and nothing is missing in between, also with more than 100 new games; a player added to it later gets the whole season too.
  - **S5** Given a team whose match day has passed, when the player clicks "Load all", then its season is loaded as well; one asked for before is loaded to the end, also when the match day passes meanwhile.
  - **S6** Given own accounts in the sidebar, then all their games of the season count without a click, because the own update loads them.

### SCOUT-023 Details of a player
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0015
- **Requirement:** WHEN the player clicks a player or a champion on SCR-facts, THE SYSTEM SHALL open SCR-player with all champions of this player and the details of the chosen one.
- **Rationale:** The boss, 2026-12-28: "it opens and has a clear back button or optionally can be opened in a new tab which sticks around and can be closed manually only".
- **Scenarios:**
  - **S1** Given a click on a player, then their most played champion is chosen; given a click on a champion, then this one.
  - **S2** Given "Back", then SCR-facts is as it was left, and the keyboard is on what was clicked.
  - **S3** Given Ctrl and a click, the middle mouse button or "Keep open in a tab", then the player gets a tab above the pages of the area Team; it stays until it is closed by hand or the app is closed, also when another page is opened. While a tab is open, no entry of the sidebar is marked.
  - **S4** Given a champion, then the page shows games, share, win rate, how well the player plays it, mastery, games of the last 14 days and the last game; for an enemy also the ban value and our answers (SCOUT-016), for one of us how it stands against the opponent (SCOUT-017).

## Later

- **Games of the league itself** (tournament codes), apart from the ranked ones. They say most about a team. Riot delivers them, as a test with an own account showed on 2026-12-28; until now they only fill the matches (MATCH-009, A-79).

## Out of scope

- A number for the strength of a player or a team, and a prediction who wins: Riot forbids alternatives to its ranking, and it would be guessing.
- Reading the pages of the leagues by itself.
- Order of picks and bans, sides, synergies: DRAFT.
