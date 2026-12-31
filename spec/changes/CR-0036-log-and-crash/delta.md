# Delta of CR-0036

## ADDED

### SET-015 The steps of the app in the log
- **Status:** approved · **Priority:** MVP · **Since:** CR-0036
- **Requirement:** THE SYSTEM SHALL write its steps into the log as short lines: start and end with version and system, each page that is opened, each load with its beginning, end, duration and numbers, each source that starts or stops answering, and each call that takes longer than one second.
- **Rationale:** The boss, 2026-12-31: "a way that we can copy the log and give it to an AI to let it analyse and fix it right away".
- **Scenarios:**
  - **S1** Given the app is started, a page is opened and matches are loaded, then the log has one line for each of these steps in this order, with date and time to the second.
  - **S2** Given a load of 1,000 matches, then it writes its beginning, every hundredth match and its end, not one line for each match.
  - **S3** Given accounts, players and teams, then the lines name them by a number, never by their name.

### SET-016 Crash log
- **Status:** approved · **Priority:** MVP · **Since:** CR-0036
- **Requirement:** WHEN the app or its page crashes, THE SYSTEM SHALL save a file of its own with the time, the version, the fault with its places in the code and the last 200 lines of the log.
- **Rationale:** The boss, 2026-12-31: "After a crash, also save a crash log."
- **Scenarios:**
  - **S1** Given a fault that ends the app, then the file is there before it ends.
  - **S2** Given a crash, when the app is started again, then it says so once and offers "Copy for an AI".
  - **S3** Given five crash files, when a sixth is written, then the oldest goes.
  - **S4** Given the PC loses its power, then the next start notes in the log that the app did not end by itself.

### SET-017 Copy the log for an AI
- **Status:** approved · **Priority:** MVP · **Since:** CR-0036
- **Requirement:** WHEN the player chooses "Copy for an AI" (`settings.log.copy`), THE SYSTEM SHALL put one text into the clipboard: what the app is, its version and system, the number of stored matches, the last crash if there was one within a day, and the last 300 lines of the log.
- **Rationale:** The boss, 2026-12-31: "copy the log, and give it to an AI".
- **Scenarios:**
  - **S1** Given a log with failures, when it is copied, then the text starts with a sentence that says what is wanted and ends with the newest line.
  - **S2** Given a stored key and entered players, then neither the key nor a name of a player, a team or an account stands in the text.
  - **S3** Given an empty log, then the text says so, and the button works all the same.
- **Depends on:** SET-014, SET-015, SET-016

## MODIFIED

### SET-014 Log file
- **Status:** approved · **Priority:** MVP · **Since:** CR-0018
- **Requirement:** WHEN something fails, THE SYSTEM SHALL write one line with the time, the place and the kind of the failure into a log file, and lead to its folder from SCR-settings.
- **Rationale:** The boss, 2026-12-29: "What makes sense to get the log file actually". 2026-12-31: "Just keep some MB of it and rotate, no filling up the disk, but seeing the last hours."
- **Scenarios:**
  - **S1** Given a failed request, then the log has a line with the time, the source and the reason, without the key, without a Riot ID and without an address that holds one of them.
  - **S2** Given "Open log folder" (`settings.log.open`), then the folder opens in the file manager.
  - **S4** Given a log of 2 MB, when the next line is written, then this file becomes the older one, a new one begins, and an older one from before is gone. Both together never hold more than about 4 MB.
  - **S5** Given the same failure at the same place again and again, then it is written once an hour with the number of times it happened since.

## REMOVED

None.
