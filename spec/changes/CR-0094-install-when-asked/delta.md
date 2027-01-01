# Delta of CR-0094

## ADDED

None.

## MODIFIED

### SET-024 Update by itself
- **Status:** approved · **Priority:** MVP · **Since:** CR-0065
- **Requirement:** WHEN a newer version is published on GitHub, THE SYSTEM SHALL load it in the background and install it only when the player says so.
- **Rationale:** The boss, 2026-12-31: no own server. The releases of the public repository are enough. 2027-01-01: "Once downloaded, do nothing and show downloaded, can install. User can press then and only after that the app closes and reopens."
- **Scenarios:**
  - **S1** Given a newer version, then the status bar and the settings say "Version 1.2 is downloaded" with "Install", and nothing closes or restarts by itself.
  - **S2** Given matches are being loaded, when "Install" is chosen, then the app closes only once the current one is stored, and loading goes on afterwards.
  - **S3** Given the player closes the app without "Install", then nothing is installed, and after the next start the version is offered again without a second download.
  - **S4** Given no connection or no newer version, then nothing is said; the settings name the version and when it was last checked, with "Check now".
  - **S5** Given the app was started with `npm start`, then it never looks for updates.
  - **S6** Given the loaded file is gone when "Install" is chosen, then the app stays open, says so and offers to download it again.
  - **S7** Given a release was taken back, then from the next look on it is neither offered nor installed.
  - **S8** Given a version is published whose files are not there yet, when "Check now" is chosen, then the settings say that it is on its way and its files are missing, and do not blame the connection; by itself the app says nothing.
  - **S9** Given a newer version is being downloaded, then the status bar and the settings show a bar with how many percent have arrived.
  - **S10** Given "Install" was chosen, then Windows shows that it is installing until the app opens again.
- **Depends on:** SET-023

## REMOVED

None.
