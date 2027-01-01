# Delta CR-0068

## ADDED

### SET-025 Choose the language
- **Status:** approved · **Priority:** MVP · **Since:** CR-0068
- **Requirement:** THE SYSTEM SHALL let the player choose English or German on SCR-settings, and show every text of the app in the chosen language.
- **Rationale:** The boss, 2026-12-27: "English, German ready". The team speaks German.
- **Scenarios:**
  - **S1** Given the app was never told a language, then it is in English, whatever the language of Windows is.
  - **S2** Given "Deutsch" is chosen, then all texts are German at once, without a restart: the settings stay open, and every page that was open shows what it showed before.
  - **S3** Given "Deutsch" was chosen, when the app is started again, then it is German from the first picture on, also on SCR-setup and when the storage folder is missing (SET-011).
  - **S4** Given German, then lists are written with "und", days and months with their German names, and numbers and dates in digits as Windows is set.
  - **S5** Given German, then the names of champions, teams and players, and labels the player made, stay as they are; the labels that came with the app are German.
  - **S6** Given the two choices, then each is written in its own language, "English" and "Deutsch", and can be chosen with the keyboard alone.
  - **S7** Given the note with the language is missing or cannot be read, then the app starts in English and says nothing.
- **Depends on:** NFR-INTL-001

## MODIFIED

None.

## REMOVED

None.
