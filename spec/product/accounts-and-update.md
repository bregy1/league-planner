# Accounts and update (`ACC`)

The player adds their own accounts, decides whose games are shown, and gets new matches without doing anything.

- **Journeys:** J-01, J-02 · **Screens:** SCR-shell, SCR-add-account, SCR-overview · **NFRs:** NFR-PERF-001, NFR-OFFL-001

## Out of scope

- Other people's accounts. Opponents belong to SCOUT, guests to LOOK, team mates to TEAM.
- Finding out the region by itself. Riot offers no such lookup.

## Requirements: accounts

### ACC-001 Add an account
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0002
- **Requirement:** WHEN the player submits a Riot ID and a region, THE SYSTEM SHALL look the account up at Riot and add it as a ticked box in the sidebar.
- **Rationale:** J-01 steps 2 and 3.
- **Scenarios:**
  - **S1** Given an existing Riot ID, when it is submitted, then the box appears ticked and its matches start loading.
  - **S2** Given a Riot ID that Riot does not know, when it is submitted, then `account.add.notFound` is shown and the input stays.
  - **S3** Given an input without the part after "#", when it is submitted, then `account.add.format` explains the format and Riot is not asked.
  - **S4** Given an account that is already in the list, when it is submitted again, then nothing is added and the existing box is highlighted.
  - **S5** Given no internet, when a Riot ID is submitted, then `source.offline` is shown and the input stays.
  - **S6** Given the dialog, when it opens, then the region is set to EUW and every region Riot offers can be chosen (A-01).

### ACC-002 Remove an account
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0002
- **Requirement:** WHEN the player confirms the removal of an account, THE SYSTEM SHALL take it out of the sidebar and out of all numbers.
- **Rationale:** Feature map. Its matches stay stored, because Riot may no longer have them (A-16).
- **Scenarios:**
  - **S1** Given three accounts, when one is removed, then two boxes remain and all numbers are those of the other two.
  - **S2** Given the question before removing, when it is shown, then it says that the matches stay on this PC.
  - **S3** Given a removed account, when it is added again, then its stored matches are back at once and only missing ones are fetched.

### ACC-003 Put accounts in order
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0002
- **Requirement:** WHEN the player moves an account box up or down, THE SYSTEM SHALL keep the new order.
- **Rationale:** Feature map.
- **Scenarios:**
  - **S1** Given three accounts, when the third is dragged to the top, then it is first, also after a restart.
  - **S2** Given a focused account box, when the player uses the keyboard to move it, then the result is the same as with dragging.

### ACC-004 Tick accounts on and off
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0002
- **Requirement:** WHEN the player ticks or unticks an account, THE SYSTEM SHALL show all numbers of the page for exactly the ticked accounts.
- **Rationale:** J-02; the boss asked for boxes with a checkbox on the left.
- **Scenarios:**
  - **S1** Given three ticked accounts, when one is unticked, then every number on the page is that of the other two.
  - **S2** Given one ticked account, when it is unticked, then the page shows STAT-006.S2 instead of zeros.
- **Depends on:** NFR-PERF-001

### ACC-005 Show only one account
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0002
- **Requirement:** WHEN the player clicks the name of an account, THE SYSTEM SHALL tick only this account.
- **Rationale:** J-02 step 1.
- **Scenarios:**
  - **S1** Given three ticked accounts, when a name is clicked, then only this account is ticked.
  - **S2** Given one ticked account, when "All" (`account.all`) is clicked, then all accounts are ticked.

### ACC-006 The choice stays
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0002
- **Requirement:** THE SYSTEM SHALL keep the ticked accounts until the player changes them.
- **Rationale:** Feature map.
- **Scenarios:**
  - **S1** Given two of three accounts ticked, when the player opens another page, then the same two are ticked.
  - **S2** Given two of three accounts ticked, when the app is restarted, then the same two are ticked.

### ACC-007 What an account box shows
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0002
- **Requirement:** THE SYSTEM SHALL show for each account its current name and its solo queue rank.
- **Rationale:** Mockup.
- **Scenarios:**
  - **S1** Given an account in Gold II, then its box shows "G2", and the full rank and Riot ID can be read there.
  - **S2** Given an account without a rank, then its box shows "–".
  - **S3** Given an account that was renamed at Riot, when it is updated a day later at the latest, then its box shows the new name and has the same matches as before.

## Requirements: update

### ACC-008 Update on start and by button
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0002
- **Requirement:** WHEN the app starts or the player presses "Update" (`sync.start`), THE SYSTEM SHALL fetch the new matches and the rank of every account in the sidebar.
- **Rationale:** Feature map.
- **Scenarios:**
  - **S1** Given three games played since the last update, when the app starts, then they appear on the open page without a further click.
  - **S2** Given nothing new, when the update ends, then the status bar shows the time of this update.
  - **S3** Given a running update, when the player presses "Update", then no second update starts.
  - **S4** Given an unticked account, when an update runs, then this account is updated too.

### ACC-009 Newest matches first
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0002
- **Requirement:** WHILE matches are being loaded, THE SYSTEM SHALL load the newest first and use each one as soon as it is stored.
- **Rationale:** A first load of 1,000 matches takes about 20 minutes. The app must be useful long before it ends.
- **Scenarios:**
  - **S1** Given a new account with 1,000 matches, when 100 are loaded, then SCR-overview shows the numbers of the 100 newest and "100 of 1,000 loaded".
  - **S2** Given a running load, then the progress and the expected remaining time are visible on every page.
  - **S3** Given two new accounts, when matches are loading, then the newest match of both together comes next, not one account after the other.
  - **S4** Given an account with ranked and other games, when its matches are loaded, then only the ranked ones are fetched from Riot (A-19).

### ACC-010 Continue after a break
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0002
- **Requirement:** WHEN the app starts after a load was interrupted, THE SYSTEM SHALL continue this load where it stopped.
- **Rationale:** Feature map; closing the app must cost nothing.
- **Scenarios:**
  - **S1** Given a load closed at 300 of 1,000, when the app starts again, then it continues with the 301st and none of the 300 is fetched twice.
  - **S2** Given the app was killed while storing a match, when it starts again, then this match is either complete or fetched again, never half there.

### ACC-011 Keep to Riot's limits
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0002
- **Requirement:** IF Riot answers that too many requests were sent, THEN THE SYSTEM SHALL wait as long as Riot asks and then continue by itself.
- **Rationale:** Constitution, fetch politely. A key that ignores limits can be blocked. Boss, 2026-12-27: "as few requests as possible".
- **Scenarios:**
  - **S1** Given Riot asks to wait 45 seconds, when this happens, then no request goes to Riot in this time and the load continues afterwards without a click.
  - **S2** Given this wait, then the status bar says that the app is waiting for Riot and for how long.
  - **S3** Given 200 matches to load, then the app never sends more requests than Riot's limits allow, so that Riot has no reason to refuse one.
  - **S4** Given an account whose matches are all stored, when an update runs, then Riot is asked for one list of matches and the rank, and for no match.

### ACC-012 One bad match does not stop the rest
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0002
- **Requirement:** IF a match cannot be fetched or read, THEN THE SYSTEM SHALL go on with the next one and try this one again in the next update.
- **Rationale:** J-01, what can go wrong.
- **Scenarios:**
  - **S1** Given one of ten new matches fails, when the update ends, then nine are stored and the status bar says that one is missing.
  - **S2** Given a match has failed in three updates, when the next update runs, then it is not asked for again and is counted as not available.

### ACC-013 Own matches are kept for good
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0002
- **Requirement:** THE SYSTEM SHALL keep every fetched match of an own account with Riot's complete answer, also after the account was removed.
- **Rationale:** Riot keeps matches only for a limited time (A-03), and later features need values that are not used yet.
- **Scenarios:**
  - **S1** Given a stored match that Riot no longer offers, when an update runs, then it is still there and still counts.
  - **S2** Given a match in which two of the player's accounts took part, when it is stored, then it is fetched once and appears for both accounts.
  - **S3** Given a match that only players of a deleted team played, then it is deleted with the team; archiving a team deletes nothing (SCOUT-009).
  - **S4** Given a data file of an older version of the app, when the app opens it, then it first makes a copy of the file in the same folder, in place of the copy from the last time.

### ACC-014 Gold at 15 minutes is loaded last
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0003
- **Requirement:** WHILE no match is left to load, THE SYSTEM SHALL fetch the gold at 15 minutes for the counted games of the current season, newest first.
- **Rationale:** It costs a second request per game (A-31). The numbers that need no extra request must not wait for it.
- **Scenarios:**
  - **S1** Given 30 new matches, when an update runs, then all 30 are stored before the first request for gold, and the gold of the newest game comes first.
  - **S2** Given games of this season and of the last one, then gold is fetched only for those of this season (STAT-008).
  - **S3** Given a game that ended before 15 minutes, or in which the player has no lane opponent, then nothing is fetched for it.
  - **S4** Given a game whose gold is stored, then it is never fetched again, also after a restart or when the account was removed and added again.
  - **S5** Given gold is being loaded, then the status bar shows "120 of 388" and the remaining time, and the update counts as finished: "Update" (`sync.start`) can be pressed and looks for new matches first.
  - **S6** Given Riot does not deliver the gold of one game, then the others are loaded; after three updates this one is not asked for again and shows "–".
- **Depends on:** ACC-009, ACC-011, ACC-012
