# Delta of CR-0071

## ADDED

### SCOUT-051 Keep fresh what is looked at often
- **Status:** approved · **Priority:** MVP · **Since:** CR-0071
- **Requirement:** WHEN an account was opened on two days in a row, THE SYSTEM SHALL look for its new games once a day for three more days, also without anybody opening it.
- **Rationale:** The boss, 2027-01-01. Who is looked at every day is most likely wanted again tomorrow.
- **Scenarios:**
  - **S1** Given an account opened yesterday and today, then it is refreshed once on each of the next three days on which the app runs, and not on the fourth.
  - **S2** Given it is opened again on one of them, then the three days begin again.
  - **S3** Given an account opened on a single day, then it is not refreshed again before somebody opens it.
  - **S4** Given own accounts or players of the own team, then the two hours of ACC-008 and SCOUT-008 count for them and not this rule.

## MODIFIED

### ACC-008 Update by itself and by button
- **Status:** approved · **Priority:** MVP · **Since:** CR-0002
- **Requirement:** WHEN the last update is two hours old while the app runs, or the player presses "Update" (`sync.start`), THE SYSTEM SHALL fetch the new matches and the rank of every account in the sidebar.
- **Rationale:** Feature map; the two hours are from the boss, 2027-01-01.
- **Scenarios:**
  - **S1** Given three games played since the last update, which was three hours ago, when the app starts, then they appear on the open page without a further click.
  - **S2** Given nothing new, when the update ends, then the status bar shows the time of this update.
  - **S3** Given a running update, when the player presses "Update", then no second update starts.
  - **S4** Given an unticked account, when an update runs, then this account is updated too.
  - **S5** Given the last update was 30 minutes ago, when the app starts, then Riot is not asked for new games, and "Update" asks at once.
  - **S6** Given the app stays open, then the next update comes two hours after the last one, also after the PC slept.
  - **S7** Given an account that was never looked at, or a load that was cut off, then the two hours do not hold it back.
  - **S8** Given an update that could not finish because there was no connection, then it is tried again within ten minutes, not after two hours.

### SCOUT-008 Look again when a player is opened
- **Status:** approved · **Priority:** MVP · **Since:** CR-0011
- **Requirement:** WHEN a player of a team is opened whose last look is more than two hours ago, THE SYSTEM SHALL look for their new games.
- **Rationale:** The last days before a match say most about what somebody practises. Who nobody looks at costs no request (boss, 2027-01-01: "op.gg style").
- **Scenarios:**
  - **S1** Given an enemy team looked at yesterday, when its page, its match or Face-off with it is opened, then all its players count as opened and their new games are loaded.
  - **S2** Given a team whose last match has passed, when it is opened, then the same holds; while nobody opens it, nothing is loaded.
  - **S3** Given "Renew", then every player is looked at again, also after an hour.
  - **S4** Given a player without new games since the last look, then only the list of their matches is asked for, not rank and mastery.
  - **S5** Given the own team, then its players are looked at every two hours by themselves, like the own accounts and after them.
  - **S6** Given a player who is opened while stored data is there, then the page shows it at once with how old it is, and the new games appear when they are there.
  - **S7** Given the page stays open, then the next look comes two hours after the last one.

## REMOVED

None.
