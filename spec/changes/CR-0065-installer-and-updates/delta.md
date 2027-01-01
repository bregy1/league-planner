# Delta of CR-0065

## ADDED

### SET-023 Install with one file
- **Status:** approved · **Priority:** MVP · **Since:** CR-0065
- **Requirement:** THE SYSTEM SHALL be installed for one Windows user with one file, without admin rights, and leave the data of the player untouched when it is updated or uninstalled.
- **Rationale:** Friends are no developers.
- **Scenarios:**
  - **S1** Given a PC without the app, when the file is started, then the app is installed for this user, opens, and stands in the start menu.
  - **S2** Given data of an earlier version, then they are there after installing, updating and uninstalling.
  - **S3** Given the player chooses a data folder inside the folder of the program, then it is refused with the reason, because uninstalling would delete it.
- **Depends on:** SET-009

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
- **Depends on:** SET-023

## MODIFIED

### NFR-PRIV-001 Only known sources are contacted
- **Status:** approved · **Priority:** MVP · **Since:** CR-0001
- **Requirement:** THE SYSTEM SHALL contact only the outside sources listed in ADR-0003.
- **Rationale:** Constitution: local first, no tracking, no analytics. Two addresses were added on 2026-12-31: GitHub for new versions (SET-024), and the AI the player has entered themself (ASK-007).
- **Scenarios:**
  - **S1** Given a full run of all automated tests of the app, when its internet requests are listed, then every address belongs to a source in ADR-0003.
  - **S2** Given an own AI is entered, when the app is used without choosing "Check and save" or "Ask my AI", then its address is never contacted.

## REMOVED

None.
