# Delta of CR-0053

## ADDED

### SET-020 The page comes back after a crash
- **Status:** approved · **Priority:** MVP · **Since:** CR-0053
- **Requirement:** WHEN the page of the window crashes, THE SYSTEM SHALL load it again by itself.
- **Rationale:** A blank window during a draft costs the pick.
- **Scenarios:**
  - **S1** Given a crash of the page, then the page is back within seconds and says that it crashed (SET-016), and everything that was stored is there.
  - **S2** Given it crashes again within a minute, then it is not loaded again until the next start, so that it does not go in a circle.

## MODIFIED

### SET-016 Crash log
- **Status:** approved · **Priority:** MVP · **Since:** CR-0036
- **Requirement:** WHEN the app or its page crashes, THE SYSTEM SHALL save a file of its own with the time, the version, the fault with its places in the code and the last 200 lines of the log.
- **Rationale:** The boss, 2026-12-31: "After a crash, also save a crash log."
- **Scenarios:**
  - **S1** Given a fault that ends the app, then the file is there before it ends.
  - **S2** Given a crash, when the app goes on after it (SET-020) or is started again, then it says so until that is dismissed or copied and offers "Copy for an AI".
  - **S3** Given five crash files, when a sixth is written, then the oldest goes.
  - **S4** Given the PC loses its power, then the next start notes in the log that the app did not end by itself.

## REMOVED

None.
