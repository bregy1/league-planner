# Delta of CR-0121

## ADDED

### SET-036 I want to …
- **Status:** approved · **Priority:** MVP · **Since:** CR-0121
- **Requirement:** THE SYSTEM SHALL begin the page SCR-docs with a short list of what somebody may want to do with the app, each with at most four steps and the way to the page on which it begins.
- **Rationale:** The boss, 2026-12-29: "organise it against use cases … Like this everyone knows where and how to begin".
- **Scenarios:**
  - **S1** Given the topic "I want to …", then the wishes stand in the three groups "First steps", "Solo" and "Team", one line each, and in a window of 1366 x 768 all of them are seen without scrolling.
  - **S2** Given a wish is chosen, then its steps unfold below it, and the one that was open before closes; chosen again, it closes.
  - **S3** Given an open wish, then a button leads to the page on which it begins, also in the other area; where numbers are behind it, a second one leads to their topic in the maths, and where something has to be set up first, to its tutorial.
  - **S4** Given a step that names a page or a button, then the name is the one the app shows there, in the language in use.
  - **S5** Given no account, no team and no internet, then the list is complete all the same.
  - **S6** Given a wish was open, when the player comes back to the page, then it is still open.
  - **S7** Given a button of a wish that led to another page, then the keyboard goes on from that page, also where its numbers take a moment.
- **Depends on:** SET-032

## MODIFIED

### SET-032 Tutorials
- **Status:** approved · **Priority:** MVP · **Since:** CR-0080
- **Requirement:** THE SYSTEM SHALL explain on the page SCR-docs, in the section "Tutorials", the Riot key, the own AI, where the data is, the backup, the shared team and the matches from the leagues, each beginning with why it is needed.
- **Rationale:** The boss, 2027-01-01: "Focus on the why we would need that and for what."
- **Scenarios:**
  - **S1** Given the page is opened for the first time, then "I want to …" is chosen; after that the topic chosen last, of the whole page, while the app runs.
  - **S2** Given a tutorial, then it has the why, at most five steps or facts, and a button to the place in the app it is about.
  - **S3** Given the Riot key, then it says what the key is for, what works without it, how the two kinds of keys differ, where it is stored and that it is not to be passed on.
  - **S4** Given "Where my data is", then it names the folder in use, and a button opens it.
  - **S6** Given the field for the key in the settings or on the first start, then "Why a key?" leads to this tutorial, and back to where it was; nothing typed is lost.
  - **S7** Given no account, no team and no internet, then the section is complete all the same.
  - **S8** Given "Shared team", then it says who gives the code, where it is entered and what the others see and change, and the button leads to the box "Sharing".
  - **S9** Given "Matches from the leagues", then it says what comes by itself from the Alpine League, how a page of the Prime League is copied and where it is pasted, who plays, and what the app keeps of a page; the button leads to SCR-matches.

## REMOVED

None.
