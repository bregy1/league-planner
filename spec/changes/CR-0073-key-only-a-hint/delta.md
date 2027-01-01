# Delta of CR-0073

## ADDED

### SET-030 Ask for the key on every page
- **Status:** approved · **Priority:** MVP · **Since:** CR-0073
- **Requirement:** WHILE "Always ask me for the Riot key" is switched on and Riot rejects the stored key, THE SYSTEM SHALL show a notice with a field for a new key on every page.
- **Rationale:** Whoever loads the matches for the others renews a development key every day, and that must take seconds.
- **Scenarios:**
  - **S1** Given nothing was chosen, or the choice cannot be read, then it is off.
  - **S2** Given it is on, when the key has ended, then the notice `key.expired` with the field is above every page, the status bar has no entry for it, and SCR-settings has no second field.
  - **S3** Given the key has ended already, when it is switched on or off, then the notice comes or goes at once.
  - **S4** Given it was chosen, when the app starts again or the data is in another folder, then it still holds; it is kept in the Windows profile, because the key is there as well. An ended key is known again at once, also when nothing is due.
  - **S5** Given the choice cannot be kept, then a line below it says so.

## MODIFIED

### SET-003 Say when the key no longer works
- **Status:** approved · **Priority:** MVP · **Since:** CR-0002
- **Requirement:** IF Riot rejects the stored key, THEN THE SYSTEM SHALL pause all requests to Riot and say with one entry in the status bar that only stored data is shown.
- **Rationale:** A development key ends every 24 hours. Most of us need no own key, so it must not be in the way (boss, 2027-01-01).
- **Scenarios:**
  - **S1** Given a key that has expired, when the next update starts, then the status bar says `key.hint`, Riot is not named there a second time as not working, and no further request goes to Riot.
  - **S2** Given this entry, when it is clicked, then SCR-settings opens with the field for a new key ready to type; with a valid key the entry disappears and the paused update continues where it stopped.
  - **S3** Given this entry, when the player ignores it, then all stored data can still be used.

## REMOVED

None.
