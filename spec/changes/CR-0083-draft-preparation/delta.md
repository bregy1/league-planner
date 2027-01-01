# Delta of CR-0083

## ADDED

### DRAFT-023 Prepare the draft
- **Status:** approved · **Priority:** MVP · **Since:** CR-0083
- **Requirement:** THE SYSTEM SHALL have a part "Draft preparation" on SCR-facts, between "Facts" and "AI analysis", with the questions of DRAFT-001 and the notes about the chosen enemy team.
- **Rationale:** The boss, 2027-01-01: the questions in the draft are "more confusing and something which has to be added to the face off as new sub category".
- **Scenarios:**
  - **S1** Given our team and an enemy team, then the questions are about these two, before anything is banned or picked, and with the substitutes that are chosen on the page.
  - **S2** Given a fearless match with this team that is still to come or is today, and games of it with a result, then the champions picked in those games are gone for both, and the part says so.
  - **S3** Given only one team, or one that is hidden, then the part says what is missing for the questions; the notes about an enemy team are there all the same.
  - **S4** Given the draft page of a match, then a button leads to this part, with our team and this enemy.
- **Depends on:** SCOUT-025, SCOUT-048, DRAFT-001

### DRAFT-024 Notes for the match day
- **Status:** approved · **Priority:** MVP · **Since:** CR-0083
- **Requirement:** WHEN the player writes into the notes of the draft preparation, THE SYSTEM SHALL keep the text with this enemy team.
- **Rationale:** The boss, 2027-01-01: "Would be also nice to be able to save notes and text in the draft preparation!"
- **Scenarios:**
  - **S1** Given a text of several lines, then it stands there again as it was written, also after a restart, and with the next match against this team.
  - **S2** Given typing pauses, or the field, the page or the app is left in any way, then the text is stored by itself, and a word beside the field says that it is.
  - **S3** Given the text cannot be stored, then it stays in the field, the page says so, and it is stored with the next try.
  - **S4** Given more than 9'000 characters, then the field says how many of 10'000 are used, and takes no more than that.
  - **S5** Given a team is deleted, then its notes go with it; the question before says so when there are any.

### DRAFT-025 The draft is experimental
- **Status:** approved · **Priority:** MVP · **Since:** CR-0083
- **Requirement:** THE SYSTEM SHALL mark the page with the draft of a match as experimental.
- **Rationale:** The boss, 2027-01-01: "mark the drafter as experimental, we probably will enhance it a bit more at some point".
- **Scenarios:**
  - **S1** Given a match with a draft, then "Experimental" stands beside its name, or below it where there is no room, and says with the pointer or the focus on it that the page works and will be extended.
  - **S2** Given a match with results only, then the mark is not there.

## MODIFIED

### DRAFT-001 Ask questions
- **Status:** approved · **Priority:** MVP · **Since:** CR-0014
- **Requirement:** THE SYSTEM SHALL show seven questions in the part "Draft preparation" as a numbered list with a question mark each, in the order in which they come up in a draft, each with a short answer, and the full answer of the chosen one below it.
- **Rationale:** The boss, 2026-12-28: "instead of just seeing the overview i want ask questions like: What to draft botlane, how to counter this or that". And: "i like an ordered manner, so basically they stand out with a question mark icon and a list". 2027-01-01: not on the draft page, where they confuse.
- **Scenarios:**
  - **S1** Given both teams loaded, then the questions are: what do we ban (SCOUT-015), what do we draft as a pair (DRAFT-002), how do we counter a champion (SCOUT-016, DRAFT-003), what do we pick first (DRAFT-004), where are they thin (DRAFT-005), what could they ban from us (DRAFT-006), what is left (DRAFT-007).
  - **S2** Given the first visit, then no question is open; the one opened last stays open while the app is open.
  - **S3** Given a substitute, then all short answers follow.
  - **S4** Given no own team or no enemy team, or games that are still to come, then one sentence says what is missing, in place of the questions.
  - **S5** Given the question how to counter a champion, then it is about the one they take most likely; another one can be chosen.
  - **S6** Given no public number for the matchup, or two answers that are equal as they are shown, then the short answer says so and names no single champion or pair.

### DRAFT-017 Write down what we decided
- **Status:** approved · **Priority:** MVP · **Since:** CR-0015
- **Requirement:** WHEN the player writes an answer to a question of DRAFT-001, THE SYSTEM SHALL keep it with this enemy team and tick the question.
- **Rationale:** The boss: "we can answer what we want or dont have to".
- **Scenarios:**
  - **S1** Given a text under "What do we ban?", then the question has a tick in place of the question mark, and the text stands under it, also after a restart.
  - **S2** Given the text is emptied, then the question mark is back.
  - **S3** Given answers that were written into a game by an earlier version, then those of the newest such game stand here.
