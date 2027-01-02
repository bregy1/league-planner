# Delta of CR-0114

## IN SCOPE

IMP-001 to IMP-010, as they stand in `spec/product/from-the-leagues.md`.

## MODIFIED

### MATCH-001 Create a match
- **Status:** approved · **Priority:** MVP · **Since:** CR-0015
- **Requirement:** WHEN the player chooses an enemy team, a date and a league, THE SYSTEM SHALL create a match with its first game.
- **Rationale:** The boss, 2026-12-28: "we can select 2 teams and create a new match with a date. Then, it is either alpine league, or prime league".
- **Scenarios:**
  - **S1** Given the form, then "With draft" and "Fearless" are ticked, and the league is that of the last match.
  - **S2** Given a match with a draft, when it is created, then the draft of game 1 opens.
  - **S3** Given no enemy team, then the form says so and leads to the teams, and a page of the Prime League can be pasted all the same (IMP-002).

### MATCH-008 Another date, time or league (was: "Another date or league")
- **Status:** approved · **Priority:** MVP · **Since:** CR-0015
- **Requirement:** WHEN the player changes the date, the time or the league of a match, THE SYSTEM SHALL store it and keep the games of the match as they are.
- **Rationale:** Match days are postponed, and dates are mistyped. Without this the match would have to be deleted with its drafts (A-111).
- **Scenarios:**
  - **S1** Given a match with a draft, when its date is changed, then the list shows the new date, and the draft is as it was.
  - **S2** Given a match whose enemy team is deleted, then its date, time and league can only be read (A-108).

### NFR-PRIV-001 Only known sources are contacted
- **Status:** approved · **Priority:** MVP · **Since:** CR-0001
- **Requirement:** THE SYSTEM SHALL contact only the outside sources listed in ADR-0003.
- **Rationale:** Constitution: local first, no tracking, no analytics. Two addresses were added on 2026-12-31: GitHub for new versions (SET-024), and the AI the player has entered themself (ASK-007). On 2027-01-02 the public pages of the Alpine League were added (ADR-0016).
- **Scenarios:**
  - **S1** Given a full run of all automated tests of the app, when its internet requests are listed, then every address belongs to a source in ADR-0003.
  - **S2** Given an own AI is entered, when the app is used without choosing "Check and save" or "Ask my AI", then its address is never contacted.
  - **S3** Given no link of our team at the Alpine League is stored, then the Alpine League is never contacted; the Prime League never is.

### SET-032 Tutorials
- **Status:** approved · **Priority:** MVP · **Since:** CR-0080
- **Requirement:** THE SYSTEM SHALL explain on the page SCR-docs, in the section "Tutorials", the Riot key, the own AI, where the data is, the backup, the shared team and the matches from the leagues, each beginning with why it is needed.
- **Rationale:** The boss, 2027-01-01: "Focus on the why we would need that and for what."
- **Scenarios:**
  - **S1** Given the page is opened for the first time, then "Riot key" is chosen; after that the topic chosen last, of both sections, while the app runs.
  - **S2** Given a tutorial, then it has the why, at most five steps or facts, and a button to the place in the app it is about.
  - **S3** Given the Riot key, then it says what the key is for, what works without it, how the two kinds of keys differ, where it is stored and that it is not to be passed on.
  - **S4** Given "Where my data is", then it names the folder in use, and a button opens it.
  - **S6** Given the field for the key in the settings or on the first start, then "Why a key?" leads to this tutorial, and back to where it was; nothing typed is lost.
  - **S7** Given no account, no team and no internet, then the section is complete all the same.
  - **S8** Given "Shared team", then it says who gives the code, where it is entered and what the others see and change, and the button leads to the box "Sharing".
  - **S9** Given "Matches from the leagues", then it says what comes by itself from the Alpine League, how a page of the Prime League is copied and where it is pasted, who plays, and what the app keeps of a page; the button leads to SCR-matches.

## REMOVED

None.
