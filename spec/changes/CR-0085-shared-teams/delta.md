# Delta of CR-0085

## IN SCOPE

TEAM-007.

## MODIFIED

### SCOUT-003 The own team
- **Status:** approved · **Priority:** MVP · **Since:** CR-0011
- **Requirement:** THE SYSTEM SHALL keep one own team, in which one player can be "me" and then stands for all accounts in the sidebar.
- **Rationale:** The team is the same for every comparison, and a new own account belongs to it by itself. The boss, 2027-01-01: "our own team which should be named".
- **Scenarios:**
  - **S1** Given the own team with "me" as mid, when an account is added in the sidebar, then its games count for the mid player without any further input.
  - **S2** Given no own team yet, then SCR-teams and SCR-match lead to entering it, and the enemy team can already be looked at.
  - **S3** Given an account without a tick in the sidebar, then it counts for the team all the same.
  - **S4** Given a name for the own team, then it stands in the list of teams, over the open team, in Face-off and over a match; without one it is "Our team" there. In a sentence the app always says "we".

### SET-022 The data is on this PC (was: "The data is only on this PC")
- **Status:** approved · **Priority:** MVP · **Since:** CR-0057
- **Requirement:** THE SYSTEM SHALL say on the first page of an empty app and in the settings that everything is stored on this PC and that only an activation code gives a part of it to the team, in which folder it is, and what a backup of it saves.
- **Rationale:** The boss, 2026-12-31: "For the user it has to be clear that his profile is NOT stored online … and which folder they need to back up."
- **Scenarios:**
  - **S1** Given no key or no account yet, then the page says it in at most three short sentences, names the folder, and has a button that opens it.
  - **S2** Given the settings, then the same stands beside the data folder: matches of the last two years can be loaded again from Riot; teams, drafts, notes, ratings, labels and the ranks of past seasons cannot.
  - **S3** Given another folder is chosen, then the hint names the new one.
  - **S4** Given the first account is there, then the hint is no longer on the pages, only in the settings.
- **Depends on:** SET-009

### SET-032 Tutorials
- **Status:** approved · **Priority:** MVP · **Since:** CR-0080
- **Requirement:** THE SYSTEM SHALL explain on the page SCR-docs, in the section "Tutorials", the Riot key, the own AI, where the data is, the backup and the shared team, each beginning with why it is needed.
- **Rationale:** The boss, 2027-01-01: "Focus on the why we would need that and for what."
- **Scenarios:**
  - **S1** Given the page is opened for the first time, then "Riot key" is chosen; after that the topic chosen last, of both sections, while the app runs.
  - **S2** Given a tutorial, then it has the why, at most five steps or facts, and a button to the place in the app it is about.
  - **S3** Given the Riot key, then it says what the key is for, what works without it, how the two kinds of keys differ, where it is stored and that it is not to be passed on.
  - **S4** Given "Where my data is", then it names the folder in use, and a button opens it.
  - **S6** Given the field for the key in the settings or on the first start, then "Why a key?" leads to this tutorial, and back to where it was; nothing typed is lost.
  - **S7** Given no account, no team and no internet, then the section is complete all the same.
  - **S8** Given "Shared team", then it says who gives the code, where it is entered and what the others see and change, and the button leads to the box "Sharing".
