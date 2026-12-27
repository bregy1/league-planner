# Setup and settings (`SET`)

The player connects the app to Riot once and can always see whether every outside source works.

- **Journeys:** J-01 · **Screens:** SCR-setup, SCR-settings, SCR-shell · **NFRs:** NFR-SEC-001, NFR-PRIV-001, NFR-INTL-001

## Out of scope

- Login or several players on one PC (A-04).
- Language choice, folder of the database, export and import. They are MVP and get their requirements before slice 6 (A-21).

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
