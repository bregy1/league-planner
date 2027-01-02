# Delta of CR-0112

## ADDED

### ASK-016 Rate an answer of the AI
- **Status:** approved · **Priority:** MVP · **Since:** CR-0112
- **Requirement:** THE SYSTEM SHALL let the player say of each answer of the AI whether it was good, and ask what was missing when it was not.
- **Rationale:** The boss, 2027-01-02. Only who reads the answers knows what the prompts lack.
- **Scenarios:**
  - **S1** Given an answer in a chat or an analysis on SCR-facts, then "Good" and "Not good" stand below it, and the chosen one is marked, also after a restart.
  - **S2** Given "Not good", then two fields ask "What info was missing?" and "What would you like to know?"; both can stay empty, and the rating counts already before "Save".
  - **S3** Given a rating, then another click changes it or takes it back, and "Good" empties both fields.
  - **S4** Given a rating, then it is stored with the two texts, what the answer was about (such as "a game"), the prompt and its version, the model, the language, the version of the app, and what kinds of data the AI wanted to look up; never with the question, the answer, a number or a game.
  - **S5** Given a known name of a player, an account or a team in one of the two texts, then the role or "our team" and "their team" stand there instead, as in a question (ASK-009.S7).
  - **S6** Given an activation code, then the ratings go to the shared database with the next exchange, and a line below the fields says so; without one they stay on this PC.
  - **S7** Given a chat or an analysis is deleted, then its rating stays.

### ASK-017 The same prompts for all
- **Status:** approved · **Priority:** MVP · **Since:** CR-0112
- **Requirement:** THE SYSTEM SHALL tell the AI how to answer with the newest prompt that is known for what is asked about: the one of the shared database, or the one that came with the app.
- **Rationale:** The boss, 2027-01-02: "store the prompt templates also in global db". So a better prompt needs no new version of the app.
- **Scenarios:**
  - **S1** Given one of a game, a profile, a team, a match, no subject and the analysis on SCR-facts, then each has one prompt of its own, with a number that goes up with each version.
  - **S2** Given a newer version in the shared database, then it is used from the next exchange on, also without a connection; given the one of the app is as new or newer, then that one is used.
  - **S3** Given any prompt, then it only says how to answer: the data, the rules about numbers and names, the look-ups, the form of an answer that the app has to read, and the language come from the app and stand there in any case.
  - **S4** Given a prompt in the shared database that is empty, longer than 6,000 characters or for something the app does not know, then it is left out.
  - **S5** Given a chat that has begun, then it keeps the text it began with.
  - **S6** Given a known name in a prompt, then it is taken out as everywhere else in the text.

### SET-035 Developer
- **Status:** approved · **Priority:** MVP · **Since:** CR-0112
- **Requirement:** THE SYSTEM SHALL have a part "Developer" in the settings with the feedback on the AI and the prompts.
- **Rationale:** The boss, 2027-01-02: "Feedback is stored in db and extractable from db in the settings, make a developper section".
- **Scenarios:**
  - **S1** Given SCR-settings, then "Developer" is the last part and folded at first.
  - **S2** Given ratings of this PC and of the others, then it says how many were good and how many not, for each prompt and version, and lists those that were not good with both texts, the newest first, with whose they are.
  - **S3** Given "Save as a file" or "Copy", then all ratings and the prompts in use come out as one text that a person or an AI can read, without the names of those who rated.
  - **S4** Given a prompt is chosen, then its text, its version and where it comes from are shown, and it can be changed; "Use on this PC" makes it count here only, and is marked as an own draft until it is published or dropped.
  - **S5** Given "Publish for all" and the login of the owner of the database, then the text becomes the next version for everybody with a code; the login is not kept, and an activation code is refused.
  - **S6** Given the shared database has not been brought up to date for this, then the part says so, and what has to be done once.
  - **S7** Given no activation code, then the ratings of this PC and own drafts work all the same.

## MODIFIED

### TEAM-001 Enter the activation code
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** WHEN the player enters an activation code, THE SYSTEM SHALL check it at the shared database and, when it is accepted, keep it on this PC, so that it is never entered again.
- **Rationale:** ADR-0015. The boss, 2027-01-01: "I give the key or login to my friends manually, it has to be entered in the settings and is stored locally".
- **Scenarios:**
  - **S1** Given a valid code in SCR-settings, then the box "Sharing" says for whom it was made, and the first exchange begins.
  - **S2** Given a text that is no code or only part of one, a code that is refused, or no connection, then the box says which of these it is, and nothing is kept.
  - **S3** Given no code, then the app works alone as before, asks nothing online for sharing, and only the box in the settings mentions it.
  - **S4** Given a stored code, then it is encrypted by Windows, only its last four characters are shown, and it is in no log, in no saved file and in no text for an AI; it can be replaced and removed.
  - **S5** Given the code was blocked meanwhile, then the status bar and the box say so, the local copy stays, and nothing is asked any more until another code is entered.
  - **S6** Given a shared database of a newer version of the app, then the box says that this app has to be updated, and nothing is read or written.
  - **S7** Given the first start, then SCR-setup takes an activation code as well as a Riot key; with a code no key is needed.
  - **S8** Given a shared database that lacks only the newest tables, then everything else is exchanged as before, what needs them waits, and the box "Sharing" says what has to be done once.

### TEAM-013 What a code can do
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** THE SYSTEM SHALL give an activation code only the rights to read, to add and to change what all of us edit.
- **Rationale:** A lost code must do little harm (ADR-0008, ADR-0015).
- **Scenarios:**
  - **S1** Given a code, then deleting, emptying, locking and changing tables and making logins are refused by the database itself.
  - **S2** Given a stored match, then it cannot be changed with a code.
  - **S3** Given the name or a peak of an account, or anything entered by hand, was overwritten, then its earlier version is kept with who and when, and no code can change or remove that.
  - **S4** Given something in the database that is not in the expected form, then it is left out, and the rest works.
  - **S5** Given the prompts for the AI, then a code can only read them; given a rating, then only the code that made it can change it.
