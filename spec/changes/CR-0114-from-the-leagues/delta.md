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

## REMOVED

None.
