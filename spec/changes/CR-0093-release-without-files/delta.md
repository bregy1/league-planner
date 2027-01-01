# Delta of CR-0093

## ADDED

None.

## MODIFIED

### SET-024 Update by itself
- **Status:** approved · **Priority:** MVP · **Since:** CR-0065
- **Requirement:** WHEN a newer version is published on GitHub, THE SYSTEM SHALL load it in the background and offer to restart.
- **Rationale:** The boss, 2026-12-31: no own server. The releases of the public repository are enough.
- **Scenarios:**
  - **S1** Given a newer version, then the status bar says "Version 1.2 is ready" with "Restart", and nothing restarts by itself.
  - **S2** Given matches are being loaded, then the restart waits until the current one is stored, and loading goes on afterwards.
  - **S3** Given the player goes on working, then the update is installed the next time the app is closed.
  - **S4** Given no connection or no newer version, then nothing is said; the settings name the version and when it was last checked, with "Check now".
  - **S5** Given the app was started with `npm start`, then it never looks for updates.
  - **S6** Given the loaded file is gone when "Restart" is chosen, then the app stays open, says so and offers to download it again.
  - **S7** Given a release was taken back, then from the next look on it is neither offered nor installed.
  - **S8** Given a version is published whose files are not there yet, when "Check now" is chosen, then the settings say that it is on its way and its files are missing, and do not blame the connection; by itself the app says nothing.
- **Depends on:** SET-023

## REMOVED

None.
