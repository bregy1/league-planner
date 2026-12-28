# Delta — CR-0015

## IN SCOPE

MATCH-001 to MATCH-008, DRAFT-009 to DRAFT-017

## MODIFIED

### SCOUT-001 Enter an enemy team
- **Status:** approved · **Priority:** MVP · **Since:** CR-0011
- **Requirement:** WHEN the player saves an enemy team with a name and at least one Riot ID, THE SYSTEM SHALL store it at once and show it on SCR-teams.
- **Rationale:** The boss, 2026-12-28: "add all summoner names a day or two earlier, and then just fetch".
- **Scenarios:**
  - **S1** Given a name and six Riot IDs, when the player saves, then the team stands in the list, also without a connection; the one with the next match comes first, those without a match after it, the newest first.
  - **S2** Given no name or no Riot ID, then nothing is saved, the field with the problem is named, and the input stays.
  - **S3** Given two Riot IDs of the same person, then they can be put together as accounts of one player.
  - **S4** Given a Riot ID entered twice in one team, then it is taken once.

### SCOUT-004 Change a team
- **Status:** approved · **Priority:** MVP · **Since:** CR-0011
- **Requirement:** THE SYSTEM SHALL let the player change every entry of a team at any time, and keep the games of the players that stay.
- **Rationale:** Line-ups change until the last evening.
- **Scenarios:**
  - **S1** Given a loaded team, when a player gets another role, then the comparison uses it at once and nothing is loaded again.
  - **S2** Given a loaded team, when a substitute is added, then only the games of the new player are loaded.
  - **S3** Given two players with the same role, then the one entered first is in the first line-up, and the other is the substitute.
  - **S4** Given an archived team, then it can be changed like any other.

### SCOUT-006 Load the players in the background
- **Status:** approved · **Priority:** MVP · **Since:** CR-0011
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

### SCOUT-008 Renew before the match
- **Status:** approved · **Priority:** MVP · **Since:** CR-0011
- **Requirement:** THE SYSTEM SHALL look for new games of a team once a day while SCOUT-006 loads it, and WHEN the player asks for it.
- **Rationale:** The last days before a match say most about what somebody practises.
- **Scenarios:**
  - **S1** Given a team looked at yesterday and a match tomorrow, when the app starts, then new games are loaded.
  - **S2** Given a team whose last match has passed, then nothing is loaded any more without a click.
  - **S3** Given "Renew", then every player is looked at again, also after an hour.
  - **S4** Given a player without new games since the last look, then only the list of their matches is asked for, not rank and mastery.

### SCOUT-009 Archive of past enemy teams
- **Status:** approved · **Priority:** MVP · **Since:** CR-0011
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

### SCOUT-012 Ten players at a glance (was: "Both teams side by side")
- **Status:** approved · **Priority:** MVP · **Since:** CR-0011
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

### SCOUT-018 Champions that are gone
- **Status:** approved · **Priority:** MVP · **Since:** CR-0011
- **Requirement:** WHILE a game of a match is open, THE SYSTEM SHALL calculate everything on SCR-match without the champions that are banned, picked or gone from an earlier game.
- **Rationale:** In a fearless series a champion picked once is gone for the following games. Bans count for one game.
- **Scenarios:**
  - **S1** Given Fiora is gone, then it stays visible as gone, Jax has 55% of the remaining games, and Fiora is no answer and no ban.
  - **S2** Given an entry of the draft is taken back, then everything is as before.

### SCOUT-020 Play with the substitute
- **Status:** approved · **Priority:** MVP · **Since:** CR-0011
- **Requirement:** WHEN the player chooses a substitute for a role on SCR-facts or SCR-match, THE SYSTEM SHALL calculate with this player.
- **Rationale:** Teams of both leagues have stand-ins.
- **Scenarios:**
  - **S1** Given Murmel for Lawine in the jungle, then the board, the bans and the answers use Murmel's champions.
  - **S2** Given a substitute of the own team, then the answers are those of the substitute.
  - **S3** Given a choice made in a match, then it is kept with this match.

### DRAFT-001 Ask questions
- **Status:** approved · **Priority:** MVP · **Since:** CR-0014
- **Requirement:** THE SYSTEM SHALL show seven questions on SCR-match as a numbered list with a question mark each, in the order in which they come up in a draft, each with a short answer, and the full answer of the chosen one below it.
- **Rationale:** The boss, 2026-12-28: "instead of just seeing the overview i want ask questions like: What to draft botlane, how to counter this or that". And: "i like an ordered manner, so basically they stand out with a question mark icon and a list".
- **Scenarios:**
  - **S1** Given both teams loaded, then the questions are: what do we ban (SCOUT-015), what do we draft as a pair (DRAFT-002), how do we counter a champion (SCOUT-016, DRAFT-003), what do we pick first (DRAFT-004), where are they thin (DRAFT-005), what could they ban from us (DRAFT-006), what is left (DRAFT-007).
  - **S2** Given the first visit, then no question is open; the one opened last stays open while the app is open.
  - **S3** Given a pick, a ban or a substitute, then all short answers follow, and those about bans and first picks never contradict the advice above them.
  - **S4** Given no own team or no enemy team any more, or games that are still to come, then the short answer says what is missing.
  - **S5** Given they have picked, then the question how to counter it is about their last pick; before that, about the champion they take most likely; another one can be chosen, and counts until their next pick.
  - **S6** Given no public number for the matchup, or two answers that are equal as they are shown, then the short answer says so and names no single champion or pair.

### DRAFT-004 What do we pick first?
- **Status:** approved · **Priority:** MVP · **Since:** CR-0014
- **Requirement:** THE SYSTEM SHALL list our known champions by how far they are ahead before their opponents have picked (ADR-0009).
- **Rationale:** Whoever picks first shows it to the other team, so the pick must stand against everything they play.
- **Scenarios:**
  - **S1** Given a champion, then its value is that of the advice (DRAFT-012); the part of the player and that of the matchups are shown.
  - **S2** Given a champion with known matchups, then the worst one is named with its champion, and how many of them are hard (−2 or less); without any, the page says that nothing is known.
  - **S3** Given a role whose opponent has no games yet, then its champions are not in the list.

### DRAFT-006 What could they ban from us?
- **Status:** approved · **Priority:** MVP · **Since:** CR-0014
- **Requirement:** THE SYSTEM SHALL list our known champions by what a ban would take from us, each with the next best choice of the same player.
- **Rationale:** Plan B is practised before the match day, not found in the draft.
- **Scenarios:**
  - **S1** Given a known champion of ours, then the value is its chance × how far it is ahead of the player's others (ADR-0009).
  - **S2** Given a player without another known champion, then the row says that there is no plan B.

### DRAFT-008 Facts to read
- **Status:** approved · **Priority:** MVP · **Since:** CR-0014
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

## ADDED

### SCOUT-023 Details of a player
- **Status:** approved · **Priority:** MVP · **Since:** CR-0015
- **Requirement:** WHEN the player clicks a player or a champion on SCR-facts, THE SYSTEM SHALL open SCR-player with all champions of this player and the details of the chosen one.
- **Rationale:** The boss, 2026-12-28: "it opens and has a clear back button or optionally can be opened in a new tab which sticks around and can be closed manually only".
- **Scenarios:**
  - **S1** Given a click on a player, then their most played champion is chosen; given a click on a champion, then this one.
  - **S2** Given "Back", then SCR-facts is as it was left, and the keyboard is on what was clicked.
  - **S3** Given Ctrl and a click, the middle mouse button or "Keep open in a tab", then the player gets a tab above the pages of the area Team; it stays until it is closed by hand or the app is closed, also when another page is opened. While a tab is open, no entry of the sidebar is marked.
  - **S4** Given a champion, then the page shows games, share, win rate, how well the player plays it, mastery, games of the last 14 days and the last game; for an enemy also the ban value and our answers (SCOUT-016), for one of us how it stands against the opponent (SCOUT-017).

## REMOVED

### SCOUT-019 They picked …
- **Reason:** replaced by the entry of the draft (DRAFT-009).
