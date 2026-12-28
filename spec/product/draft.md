# Overview and draft (`DRAFT`)

What is worth knowing about the next match, and what do we do in the draft?

- **Journeys:** J-09 · **Screens:** SCR-facts, SCR-comparison · **NFRs:** NFR-PERF-001, NFR-OFFL-001, NFR-ACC-001, NFR-INTL-001 · **Mockup:** `../design/mockups/draft.html`

Terms and values as in `enemy-team-and-comparison.md`: share, few, own estimate, matchup, ban value, gone. **Left:** not gone. **Known champion** of a player: 10 games or more in the role, and left. Numbers of two players are never compared (ADR-0007): where champions of several players stand in one list, each counts against the average of its own player.

## Requirements

### DRAFT-001 Ask questions
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** THE SYSTEM SHALL offer seven questions on SCR-comparison, each with a short answer, and show the full answer of the chosen one beside the board.
- **Rationale:** The boss, 2026-12-28: "instead of just seeing the overview i want ask questions like: What to draft botlane, how to counter this or that".
- **Scenarios:**
  - **S1** Given both teams loaded, then the questions are: what do we ban (SCOUT-015), what do we draft as a pair (DRAFT-002), how do we counter a champion (SCOUT-016, DRAFT-003), what do we pick first (DRAFT-004), where are they thin (DRAFT-005), what could they ban from us (DRAFT-006), what is left (DRAFT-007).
  - **S2** Given the first visit, then "What do we ban?" is open; the question chosen last stays open while the app is open.
  - **S3** Given a champion is marked as gone or a substitute plays, then all short answers follow.
  - **S4** Given no own team, or games that are still to come, then the short answer says what is missing.
  - **S5** Given a champion of the enemy is chosen on the board, in the list of bans or with "They picked", then the question how to counter it opens.

### DRAFT-002 What do we draft as a pair?
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** THE SYSTEM SHALL list the pairs of known champions of two of our players against two chosen champions of their opponents, the highest total first.
- **Rationale:** The boss: "What to draft botlane".
- **Scenarios:**
  - **S1** Given bot and support, then own is the mean of both own estimates, lane the mean of both matchups, and the total is both together; pairs less than 2 points behind the best say "tie".
  - **S2** Given nothing chosen, then the pairs stand against the most played champions of the two opponents that are left; others of theirs can be chosen.
  - **S3** Given ranked games the two played together on one side with exactly this pair, then the row says how many of them were won, for example "19 of 31"; it changes no total.
  - **S4** Given jungle and mid or top and jungle, then the same is shown for these two.
  - **S5** Given the same champion for both players, or one of the two chosen opponents, then there is no such pair.

### DRAFT-003 Help from the other roles
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** WHEN the question is how to counter a champion, THE SYSTEM SHALL show the results of our players of the other roles in games with this champion on the other side.
- **Rationale:** A champion is not only answered in its lane. Public numbers exist for the same lane only, so own games are all there is.
- **Scenarios:**
  - **S1** Given 5 games or more of one of our champions against it, then the row says champion, player, role and for example "8 of 11 won"; those with fewer are not listed.
  - **S2** Given several, then the order pulls few games towards one half: (won + 5) / (games + 10).

### DRAFT-004 What do we pick first?
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** THE SYSTEM SHALL list our known champions by how safe they are before the opponent has picked.
- **Rationale:** Whoever picks first shows it to the other team, so the pick must stand against everything they play.
- **Scenarios:**
  - **S1** Given a champion, then its value is (own estimate − average of its player) + its matchups against everything the lane opponent has left, weighted by their games; both parts are shown.
  - **S2** Given a champion with known matchups, then the worst one is named with its champion.
  - **S3** Given a role whose opponent has no games yet, then its champions are not in the list.

### DRAFT-005 Where are they thin?
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** THE SYSTEM SHALL show for each opponent the number of known champions, the share of the most played one, and the share of games we have a good answer to (matchup +1 or more).
- **Rationale:** One ban or one pick takes most away where somebody plays little else.
- **Scenarios:**
  - **S1** Given several opponents, then the one with the fewest known champions stands first; with the same number the one with the higher share.
  - **S2** Given an opponent with fewer than 30 games in the role, then they stand after the others and the row says "few games", because little is known about them.

### DRAFT-006 What could they ban from us?
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** THE SYSTEM SHALL list our known champions by what a ban would take from us, each with the next best choice of the same player.
- **Rationale:** Plan B is practised before the match day, not found in the draft.
- **Scenarios:**
  - **S1** Given a known champion of ours, then the value is share × (own estimate and matchups on it − the same over the other champions, weighted by games), as in ADR-0007 without its rule for one-tricks.
  - **S2** Given a player without another known champion, then the row says that there is no plan B.

### DRAFT-007 What is left for the next game?
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** THE SYSTEM SHALL show for each role which known champions both players have left, and name the one of our players with the fewest.
- **Rationale:** The Alpine League plays best of three, fearless (A-75).
- **Scenarios:**
  - **S1** Given Jinx is gone, then neither side has Jinx left.

### DRAFT-008 Facts to read
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** THE SYSTEM SHALL list on SCR-facts what stands out about the chosen enemy team and the own one, the most useful first, each with what it means and a button to the question that goes on from there.
- **Rationale:** The boss, 2026-12-28: "a general fact list i can just read through".
- **Scenarios:**
  - **S1** Given the facts of the table below, then exactly those that hold are listed; the first one is shown large.
  - **S2** Given "About them", "About us" or "About both", then only those are listed.
  - **S3** Given a click on the button of a fact, then SCR-comparison opens with that question, and with the champion or the pair the fact is about.
  - **S4** Given no games yet, or nothing that stands out, then the page says so.
  - **S5** Given champions marked as gone, then the facts do not change: they are about the match, not about one game.
  - **S6** Given another enemy team or a substitute chosen on one of the two pages, then the other one shows the same.

| Fact | About | Holds when |
|---|---|---|
| Plays one champion | them | half of the games in the role or more, with 30 games or more |
| Has just started a champion | them | 8 games or more in the last 14 days, at least 60% of all on it, and 20 games or more in the role before that |
| Hardly known | them | fewer than 30 games, and none to come |
| Plays another role | them | fewer than 30 games in the role, and more in another one |
| We have no good answer | both | 30% of the games or more on a champion against which all our known champions are 2 points or more behind |
| Two play together | them | 10 games or more on one side in the last 30 days; the two pairs with the most |
| We depend on a champion | us | first in DRAFT-006, with 35% of the games or more |
| Our practised pair | us | 10 games or more with one pair of champions, 55% won or more; the best one |
| Wins much with a champion | them | 20 games or more, 58% won or more, under half of the games; the most played one |
| Has not played | them | no ranked game for 21 days or more |
| Plays many champions | them | 6 known champions or more, none over 30% |
| Lost or won most of the last 10 | them | 8 or more of them, all in the last 14 days |
| Our safe champion | us | good (+2 or more) against 3 or more and at least half of what the opponent plays; the best of each role |
| Both teams play it | both | known on both sides |
| The substitute | them | 20 games or more in the role |
| Early or late | them | 20 games or more under and over 25 minutes, and win rates further apart than twice the standard error |

## Out of scope

- Order of picks, sides, a timer, and a draft filled in pick by pick (roadmap).
- Which champions fit together in general: no source we use says it for pairs; own games together are shown.
- A prediction who wins.
