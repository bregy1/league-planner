# Setup and settings (`SET`)

The player connects the app to Riot once and can always see whether every outside source works.

- **Journeys:** J-01 · **Screens:** SCR-setup, SCR-settings, SCR-shell · **NFRs:** NFR-SEC-001, NFR-PRIV-001, NFR-INTL-001

## Out of scope

- Login or several players on one PC (A-04).
- Language choice, export and import. They are MVP and get their requirements before slice 7 (A-21).
- Moving the Riot key: it is encrypted for this Windows user and stays in the Windows profile (A-45).

## Requirements

### SET-001 First start asks for the key
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0001
- **Requirement:** WHEN the app starts and no Riot key is stored, THE SYSTEM SHALL show SCR-setup with a short explanation of where to get a key.
- **Rationale:** Without a key nothing can be fetched; J-01 step 1.
- **Scenarios:**
  - **S1** Given a fresh installation, when the app starts, then SCR-setup shows the key field and a link to Riot's developer page.
  - **S2** Given SCR-setup, when the player clicks the link, then the page opens in the normal browser and the app stays open.
  - **S3** Given a stored key, when the app starts, then SCR-overview is shown directly.

### SET-002 Check a key before storing it
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0001
- **Requirement:** WHEN the player submits a key, THE SYSTEM SHALL store it only after Riot has accepted it in a test request.
- **Rationale:** A wrong key should show up at once, not later as missing matches.
- **Scenarios:**
  - **S1** Given a valid key, when the player submits it, then it is stored and the app goes on to adding an account, or back to where the player was.
  - **S2** Given a key Riot rejects, when it is submitted, then `setup.key.rejected` is shown, the input stays, and an earlier key stays in use.
  - **S3** Given no internet or a fault at Riot, when a key is submitted, then `setup.key.notChecked` says that the key could not be checked, and nothing is stored.
  - **S4** Given a key pasted with spaces or a line break around it, when it is submitted, then these are ignored.
- **Depends on:** NFR-SEC-001

### SET-003 Say when the key no longer works
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0002
- **Requirement:** IF Riot rejects the stored key, THEN THE SYSTEM SHALL pause all requests to Riot and show a notice with a field for a new key on every page.
- **Rationale:** A development key ends every 24 hours. Renewing it must take seconds.
- **Scenarios:**
  - **S1** Given a key that has expired, when the next update starts, then the notice `key.expired` appears and no further request goes to Riot.
  - **S2** Given the notice, when the player enters a valid key there, then the notice disappears and the paused update continues where it stopped.
  - **S3** Given the notice, when the player ignores it, then all stored data can still be used.

### SET-004 Changing the key loses nothing
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0002
- **Requirement:** WHEN a different key is stored, THE SYSTEM SHALL keep all accounts and matches and reconnect every account with Riot by its Riot ID.
- **Rationale:** Riot's internal player IDs probably differ from key to key (`tech/architecture.md`). The change from a development key to the personal key must not cost any data.
- **Scenarios:**
  - **S1** Given three accounts with 400 matches, when a new key is stored, then the same three accounts and 400 matches are shown, and the next update adds only new matches.
  - **S2** Given an account whose Riot ID was changed in the meantime, when it cannot be found with the new key, then its box shows `account.notFound` with a field for the current Riot ID, and its matches stay.
- **Depends on:** ACC-001

### SET-005 State of the sources
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0001
- **Requirement:** THE SYSTEM SHALL show on every page the game patch, the number of stored matches, and for each source in use its state and the time of its last successful answer.
- **Rationale:** The player must know how fresh the numbers are (design rule 7).
- **Scenarios:**
  - **S1** Given a successful update five minutes ago, when any page is open, then the status bar shows Riot as working with "5 min ago".
  - **S2** Given a source whose last request failed, when the status bar is shown, then it names the source as failing in text, not only by colour, and the reason and time can be read there.
  - **S3** Given a source that was never asked, then the status bar shows `source.never` instead of a time.

### SET-006 Riot notice
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0001
- **Requirement:** THE SYSTEM SHALL show in SCR-settings the notice that Riot Games does not endorse this app.
- **Rationale:** Riot's policies ask for it (constitution).
- **Scenarios:**
  - **S1** Given any state of the app, when SCR-settings is opened, then the notice is visible in full.

### SET-007 One window only
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0001
- **Requirement:** WHEN the app is started while it is already running, THE SYSTEM SHALL bring the open window to the front.
- **Rationale:** Two running copies would fetch everything twice and use up Riot's limits (A-22).
- **Scenarios:**
  - **S1** Given the app is open behind another window, when it is started again, then the open window comes to the front and no second one appears.

### SET-008 Damaged data is never overwritten
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0001
- **Requirement:** IF the stored data cannot be opened, THEN THE SYSTEM SHALL say so, name the file and leave it unchanged.
- **Rationale:** The matches may no longer exist at Riot (ACC-013). Starting with an empty file would hide the loss.
- **Scenarios:**
  - **S1** Given a damaged data file, when the app starts, then `data.unreadable` is shown with the location of the file, and the file is byte for byte the same afterwards.
  - **S2** Given a data file from a newer version of the app, when an older version starts, then `data.newer` is shown and the file is unchanged.

### SET-009 Choose the storage folder
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0005
- **Requirement:** THE SYSTEM SHALL show in SCR-settings the folder that holds the accounts, matches and pictures, and let the player choose another one.
- **Rationale:** Boss, 2026-12-28: "make the storage directory configurable".
- **Scenarios:**
  - **S1** Given nothing was changed, when SCR-settings is opened, then the folder in the Windows profile is shown.
  - **S2** Given a chosen folder that holds other files, then the app uses a folder "League Team Planner" inside it, and shows the full path before anything happens (A-44).
  - **S3** Given the player cancels, in the window of Windows or in SCR-storage, then nothing has changed.
  - **S4** Given another folder is in use, when the app is started again, then it uses the same folder, and SCR-settings offers the standard folder as well.
  - **S5** Given a folder in which the app may not write, when it is chosen, then `storage.notWritable` says so and the app goes on with the folder used so far.
  - **S6** Given a folder inside the app's own folder in the Windows profile, when it is chosen, then `storage.notAllowed` says so.
  - **S7** Given a folder on a network drive, when it is chosen, then `storage.network` says so (A-47).
  - **S8** Given the folder in use, when it is chosen again, also by another path to the same place, then `storage.same` says so.

### SET-010 Move the data
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0005
- **Requirement:** WHEN the player changes the storage folder, THE SYSTEM SHALL offer to move the data there, and delete it in the old folder only after it is complete in the new one.
- **Rationale:** Boss, 2026-12-28: "including the option to move files if I change it". The matches may no longer exist at Riot (ACC-013).
- **Scenarios:**
  - **S1** Given accounts, matches and pictures, when the player moves them, then the app shows the same numbers without a restart, everything is in the new folder, and the old one holds none of it any more.
  - **S2** Given copying fails or a copy differs from its original, then the app goes on with the old folder, whose files are unchanged, says why, and leaves no copy behind.
  - **S3** Given the player chooses to start empty, then the app shows no account, and the data in the old folder stays; when that folder is chosen again, everything is back.
  - **S4** Given the new folder already holds data of this app, then it is never overwritten: the player can only use it or cancel, and sees when it was last changed.
  - **S5** Given other files in the old folder, when the data is moved, then they stay where they are.
  - **S6** Given matches are being loaded, when the data is moved, then loading stops for it and goes on afterwards.
  - **S7** Given the folder is being changed, when the player closes the app, then it ends only after the change is complete.
- **Depends on:** SET-009

### SET-011 The storage folder is missing
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0005
- **Requirement:** IF the chosen storage folder or the data in it is missing at the start, THEN THE SYSTEM SHALL say so, name the folder and create nothing.
- **Rationale:** A drive may not be connected. Starting empty would look like all data was lost.
- **Scenarios:**
  - **S1** Given the drive with the folder is not connected, when the app starts, then `data.missing` names the folder and no new data is created.
  - **S2** Given this message, when the folder is there again and the player tries again, then the data is shown without a restart.
  - **S3** Given this message, when the player chooses another folder or the standard one, then the app uses the data there, or starts empty there if the player wants to.
  - **S4** Given data that cannot be opened for another reason (SET-008), then the player can try again or choose another folder as well, and the file stays unchanged.
- **Depends on:** SET-008, SET-009

### SET-012 Where am I?
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0016
- **Requirement:** THE SYSTEM SHALL show at the top of every page the symbol, the name and the colour it has in the sidebar.
- **Rationale:** The boss, 2026-12-28: "All the pages look super similar and it is hard to determine where we are".
- **Scenarios:**
  - **S1** Given the champion pool and then the counter pick, then the head of the page has another symbol, another name and another colour, the same as the marked entry of the sidebar.
  - **S2** Given a page inside another one, such as a champion opened from the pool, then the head says "Champion pool › Ahri", and its first part leads back.
  - **S3** Given somebody who does not see colours, then symbol and name say the same.
