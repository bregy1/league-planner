# Delta of CR-0080

## ADDED

### SET-031 About the app
- **Status:** approved · **Priority:** MVP · **Since:** CR-0080
- **Requirement:** THE SYSTEM SHALL describe on the page SCR-about what the app is for and what it offers in the areas Solo and Team.
- **Rationale:** The boss, 2027-01-01: "for people who are new to it"; "The app aims to enhance existing tools rather than to replace."
- **Scenarios:**
  - **S1** Given the page, then it says in two or three sentences what the app aims at, and below it what it offers, Solo and Team beside each other, each point in one line.
  - **S2** Given a point, when it is clicked, then the page it is about opens, also in the other area.
  - **S3** Given no account, no team and no internet, then the page is complete all the same.
  - **S4** Given the area Solo or Team, then "About" is the last entry of the group "Library" in the sidebar.
  - **S5** Given the first start, before a key is entered, then a quiet link leads to the same text and back; its points lead nowhere yet.
  - **S6** Given the last line, then it names the sources and says that Riot Games does not endorse the app.

### SET-032 Tutorials
- **Status:** approved · **Priority:** MVP · **Since:** CR-0080
- **Requirement:** THE SYSTEM SHALL explain on the page SCR-docs, in the section "Tutorials", the Riot key, the own AI, where the data is, the backup and the shared team, each beginning with why it is needed.
- **Rationale:** The boss, 2027-01-01: "Focus on the why we would need that and for what."
- **Scenarios:**
  - **S1** Given the page is opened for the first time, then "Riot key" is chosen; after that the topic chosen last, of both sections, while the app runs.
  - **S2** Given a tutorial, then it has the why, at most five steps or facts, and a button to the place in the app it is about.
  - **S3** Given the Riot key, then it says what the key is for, what works without it, how the two kinds of keys differ, where it is stored and that it is not to be passed on.
  - **S4** Given "Where my data is", then it names the folder in use, and a button opens it.
  - **S5** Given something the app cannot do yet, then it is marked so in words.
  - **S6** Given the field for the key in the settings or on the first start, then "Why a key?" leads to this tutorial, and back to where it was; nothing typed is lost.
  - **S7** Given no account, no team and no internet, then the section is complete all the same.

## MODIFIED

### SET-018 Maths
- **Status:** approved · **Priority:** MVP · **Since:** CR-0046
- **Requirement:** THE SYSTEM SHALL explain on the page SCR-docs, in the section "Maths", how it works out the champion pool, counters, blind picks, bans, the pick advice, lanes, synergies and strengths, each with the question it answers, the formula in words, one worked example, and what the number does not know.
- **Rationale:** The boss, 2026-12-31: "I really like to have an overview how counters are calculated for example. It has to be well structured, not bloated, but still with detail"; and 2027-01-01: "The second section is basically maths, but all under docs".
- **Scenarios:**
  - **S1** Given a topic is chosen, then only this one is there; when the player comes back to the page, then it is still chosen.
  - **S2** Given the worked example of a topic, then every step shows its numbers, and the results are worked out by the same functions as everywhere else in the app.
  - **S3** Given a window of 1366 x 768, then the question, the formula and the example of each topic are seen without scrolling.
  - **S4** Given no account, no team and no internet, then the page is complete all the same.
  - **S5** Given the examples, then their champions are real and their players and numbers are marked as invented.
  - **S6** Given the topic "Lanes", then the example follows one lane from the stored games of two champions to the call on the map, and one line says what a clearly won lane is worth for the game.
  - **S7** Given the topic "Synergies", then the example follows one pair from its games to "together", and one line says how a pair against a pair is worked out.
  - **S8** Given "What it does not know" of the lanes, then it names what was tested and did not hold: champions that often win their lane do not win more matches (49 to 51%), and outscaling is a tendency without proof.
