# Non-functional requirements

Qualities the whole app must have. Same format and statuses as product requirements (`spec/README.md`).

## Performance (`PERF`)

### NFR-PERF-001 Fast switching
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0002
- **Requirement:** THE SYSTEM SHALL show the new numbers within 200 ms after a change of accounts or filters, with 5,000 stored matches.
- **Rationale:** Constitution, quality bars.
- **Scenarios:**
  - **S1** Given 5,000 stored matches of three accounts, when an account is unticked on SCR-overview, then all numbers are updated within 200 ms on the boss's PC.
  - **S2** Given the same matches, when a filter, the grouping or the kind of opponent is changed on SCR-statistics, then the page is updated within 200 ms.
  - **S3** Given the same matches, when the page of the most played champion is opened, then it is shown within 200 ms.

## Offline and connectivity (`OFFL`)

### NFR-OFFL-001 Stored data works offline
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0002
- **Requirement:** WHILE there is no internet, THE SYSTEM SHALL keep every page usable with the stored data.
- **Rationale:** Constitution, quality bars.
- **Scenarios:**
  - **S1** Given stored matches and no internet, when the app starts, then SCR-overview shows the same numbers as before and the status bar says that Riot cannot be reached.
  - **S2** Given no internet, when a champion picture is not stored yet, then the champion's initials are shown in its place.

## Privacy (`PRIV`)

### NFR-PRIV-001 Only known sources are contacted
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0001
- **Requirement:** THE SYSTEM SHALL contact only the outside sources listed in ADR-0003.
- **Rationale:** Constitution: local first, no tracking, no analytics.
- **Scenarios:**
  - **S1** Given a full run of all automated tests of the app, when its internet requests are listed, then every address belongs to a source in ADR-0003.

## Security (`SEC`)

### NFR-SEC-001 The Riot key stays secret
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0001
- **Requirement:** THE SYSTEM SHALL keep the Riot key encrypted on the PC and send it to nobody but Riot.
- **Rationale:** Constitution: no secrets in the repository or the program.
- **Scenarios:**
  - **S1** Given a stored key, when the files and logs of the app are searched for it, then it is found nowhere in readable form.
  - **S2** Given a stored key, when SCR-settings is opened, then only its last four characters are visible.
  - **S3** Given a request to any source other than Riot, then it does not contain the key.

## Accessibility (`ACC`)

### NFR-ACC-001 Usable by keyboard and without colour
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0001
- **Requirement:** THE SYSTEM SHALL meet the accessibility musts in `design/direction.md` on every page.
- **Rationale:** Assumption A-11.
- **Scenarios:**
  - **S1** Given any page, when only the keyboard is used, then every control can be reached and used, and the focus is visible.
  - **S2** Given any text on its background, then the contrast is at least 4.5 : 1.
  - **S3** Given a value shown in blue or red, then a sign, letter or word says the same.

## Internationalisation (`INTL`)

### NFR-INTL-001 No fixed texts
- **Status:** implemented · **Priority:** MVP · **Since:** CR-0001
- **Requirement:** THE SYSTEM SHALL take every visible text from the language files.
- **Rationale:** Constitution, languages.
- **Scenarios:**
  - **S1** Given the English and the German language file, when they are compared, then both contain the same keys.
  - **S2** Given a text that is missing in German, when German is active, then the English text is shown, never the key.
