# Delta CR-0069

## ADDED

### SET-026 Save everything as one file
- **Status:** approved · **Priority:** MVP · **Since:** CR-0069
- **Requirement:** WHEN the player chooses "Save as a file" on SCR-settings, THE SYSTEM SHALL write all its data into one file at the place the player chooses.
- **Rationale:** Feature map, MVP. The data is only on this PC (SET-022).
- **Scenarios:**
  - **S1** Given accounts, matches, teams, drafts, notes and labels, when they are saved, then one file with the day in its name holds all of it, and the page says where it is, how large it is and when it was saved.
  - **S2** Given the file, then neither the Riot key nor the key of the own AI is in it, and the page says so beside the button, together with the fact that the Riot IDs of other players are in it.
  - **S3** Given matches are being loaded while the file is written, then it holds a complete state of one moment, and loading goes on.
  - **S4** Given the place is full, or the app may not write there, then `backup.failed` says why, no half file is left, and a file that was there before is unchanged.
  - **S5** Given the window of Windows is cancelled, then nothing happens.
  - **S6** Given the file the app is working with is chosen as the place, then it is refused and unchanged.
- **Depends on:** SET-022

### SET-027 Bring a saved file back
- **Status:** approved · **Priority:** MVP · **Since:** CR-0069
- **Requirement:** WHEN the player chooses a saved file and confirms it, THE SYSTEM SHALL put its data in the place of the present data.
- **Rationale:** Feature map, MVP: a new PC, a broken disk.
- **Scenarios:**
  - **S1** Given a saved file is chosen, then a dialog shows the file and the present data beside each other, each with its last change, accounts, matches and teams, and nothing has changed yet.
  - **S2** Given it is confirmed, then the app shows the numbers of the file without a restart, and everything typed in until then is that of the file.
  - **S3** Given it is confirmed, then the data of before stays in the same folder as "planner-before-restore.sqlite", in the place of an older one, or with the time in its name when that place cannot be taken, and the page names it.
  - **S4** Given a file that is damaged, comes from another program, or was written by a newer version, then the dialog says which of them it is, and nothing can be confirmed.
  - **S5** Given a file of an older version, then it is converted, and the saved file itself stays unchanged.
  - **S6** Given copying or converting fails on the way, then the app goes on with the data of before and says why. Only when that data cannot be put back either does it go on with the data of the file, and names the file that holds the data of before. Data that cannot be opened is left as it is: beside damaged data the message offers the previous data with a button of its own, and the damaged file is kept.
  - **S7** Given matches are being loaded, or the player closes the app in the middle, then loading stops for it and goes on afterwards, and the app ends only once it is complete.
  - **S8** Given it is cancelled, then nothing has changed.
  - **S9** Given a new PC with a key and no data yet, then the empty profile leads to this as well.
- **Depends on:** SET-026, SET-008, SET-010

## MODIFIED

None.

## REMOVED

None.
