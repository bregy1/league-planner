# Delta of CR-0032

## ADDED

None.

## MODIFIED

### STAT-002 Which games count
- **Status:** approved · **Priority:** MVP · **Since:** CR-0002
- **Requirement:** THE SYSTEM SHALL count only finished games of the ranked queues (solo, flex, Ranked 5s) and games with a tournament code.
- **Rationale:** Boss, 2026-12-27: "Ranked only." Boss, 2026-12-29: Ranked 5s and the tournament games as well, "just so we have all together".
- **Scenarios:**
  - **S1** Given 6 solo, 4 flex and 5 ARAM games, then the overview counts 10 games.
  - **S2** Given a game that ended early as a remake, then it is neither a win nor a loss and is not counted.
  - **S3** Given a normal, Swiftplay or Clash game, then it is not counted.
  - **S4** Given 2 games of Ranked 5s and 1 with a tournament code besides, then the overview counts 13 games, and the queue filter offers both kinds. Without such a game the filter does not name them.
  - **S5** Given a stored game of a queue the app does not know, then it is not counted, and everything else works.

### STAT-024 Highest rank
- **Status:** approved · **Priority:** MVP · **Since:** CR-0016
- **Requirement:** THE SYSTEM SHALL show at the top of SCR-overview the highest rank of the chosen accounts in the chosen queue.
- **Rationale:** The boss, 2026-12-28: "I like the highest rank to be displayed, it just looks good"; 2026-12-29: "Solo chosen: show the solo rank. Flex chosen: the flex rank. None chosen: the highest."
- **Scenarios:**
  - **S1** Given accounts in Gold II and Emerald IV, both chosen, then "Emerald IV" stands there with its points, the name of the account and a crest in the colour of the tier.
  - **S2** Given two accounts in the same tier and division, then the one with more points counts; from Master on only the points count within a tier.
  - **S3** Given no chosen account with a rank in the chosen queue, then nothing is shown in its place.
  - **S4** Given "All queues", then the highest rank of any queue is shown, with the name of its queue.
  - **S5** Given "Flex", then only flex ranks count, also when a solo rank is higher.
  - **S6** Given "Tournament", which has no rank, then the highest rank of any queue is shown.

### ACC-007 What an account box shows
- **Status:** approved · **Priority:** MVP · **Since:** CR-0002
- **Requirement:** THE SYSTEM SHALL show for each account its current name and its rank in the queue that is chosen on the page.
- **Rationale:** Mockup. The boss, 2026-12-29: the rank follows the queue.
- **Scenarios:**
  - **S1** Given an account in Gold II, then its box shows "G2", and the full rank and Riot ID can be read there.
  - **S2** Given an account without a rank, then its box shows "–".
  - **S3** Given an account that was renamed at Riot, when it is updated a day later at the latest, then its box shows the new name and has the same matches as before.
  - **S4** Given an account in Gold II in solo and Platinum IV in flex, then its box shows "G2" with "Solo", "P4" with "Flex" and "P4" with "All queues", and all its ranks can be read there.

### ACC-009 Newest matches first
- **Status:** approved · **Priority:** MVP · **Since:** CR-0002
- **Requirement:** WHILE matches are being loaded, THE SYSTEM SHALL load the newest first and use each one as soon as it is stored.
- **Rationale:** A first load of 1,000 matches takes about 20 minutes. The app must be useful long before it ends.
- **Scenarios:**
  - **S1** Given a new account with 1,000 matches, when 100 are loaded, then SCR-overview shows the numbers of the 100 newest and "100 of 1,000 loaded".
  - **S2** Given a running load, then the progress and the expected remaining time are visible on every page.
  - **S3** Given two new accounts, when matches are loading, then the newest match of both together comes next, not one account after the other.
  - **S4** Given an account with ranked, tournament and other games, when its matches are loaded, then only the ranked ones and those with a tournament code are fetched from Riot (A-19).

## REMOVED

None.
