# Ask an AI (`ASK`)

What does an AI make of both teams, a game or my profile, without the app bringing an AI of its own?

- **Journeys:** J-09 · **Screens:** SCR-facts, SCR-ai · **NFRs:** NFR-PRIV-001, NFR-SEC-001, NFR-OFFL-001, NFR-ACC-001, NFR-INTL-001 · **Mockup:** `../design/mockups/ai-analysis.html`, `../design/mockups/ai-section.html` · **Notes:** `../../notes/2026-12-29-feedback-matches.md` (section "AI analysis")

The app writes a prompt, the player gives it to any AI they like and pastes the answer. Who has an own key for an AI can enter it in the settings and ask from the app with one click (ASK-007, ASK-008); without one, copy and paste stays as it is. With an own AI there are also chats about a game, a profile, a team or a match (CR-0101). There is never an AI for everybody (boss, 2026-12-31).

**What goes into a prompt or a chat:** results from Riot's matches that this PC has stored, and the champion labels. **What never does:** names of players, accounts and teams, and any number from OP.GG or Lolalytics or worked out with one, because their terms do not cover handing their numbers to an AI (ADR-0003). The AI reads "their Top", the app puts the name back in.

## Requirements

### ASK-001 Prompt for the two teams
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** WHEN the player chooses "Copy prompt" on the part "AI analysis" of SCR-facts, THE SYSTEM SHALL copy one text with the task, what is known about both teams, and the form of the answer.
- **Rationale:** The boss, 2026-12-29: "Export to prompt", with the data of the teams, what the AI shall do, and the format of the answer.
- **Scenarios:**
  - **S1** Given two teams, then the text has for each role of both sides the most played champions with games, win rate and games of the last 14 days, the labels of these champions, and how many games are behind it.
  - **S2** Given results of our team into a champion they play, from 5 games on, then they are in the text.
  - **S3** Given a match with games already played, then their picks, bans and results are in the text, and in a fearless match that is not over the champions that are gone. Given only a match whose day is past, then its picks and bans are in the text as an earlier match, and nothing is gone.
  - **S4** Given any prompt, then no name of a player, an account or a team is in it, and no number from OP.GG or Lolalytics or worked out with one.
  - **S5** Given any prompt, then it asks for several options with reasons and not for one order, says that a number that is not in the text must not be made up, and names the patch.
  - **S6** Given a prompt was copied, then the page says so and how long the text is; the text can be read before it is copied.
  - **S7** Given a role without a player or without stored games, then the text says that nothing is known there.
  - **S8** Given a known name of a player, an account or a team in the own question or in the name of an own label, then the role or "our team" and "their team" stand there instead, also with a German or English "s" behind it, and for one word of a name of several words. Names of champions and labels of the app stay as they are.

### ASK-002 What the AI is asked
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** THE SYSTEM SHALL let the player choose which of the four questions go into the prompt: bans, first picks, win conditions, and what to practise until the match.
- **Rationale:** A short prompt gets a better answer, and a day before the match nobody practises any more.
- **Scenarios:**
  - **S1** Given nothing was chosen before, then all four are ticked; given a choice, then it is still there after a restart.
  - **S2** Given an own question is typed, then it stands in the prompt as well, and its answer in the analysis.
  - **S3** Given no question is ticked and none typed, then "Copy prompt" cannot be pressed and the page says why.
  - **S4** Given the language of the app is German, then the AI is asked to answer in German, with the terms of the game in English.

### ASK-003 Paste the answer
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** WHEN the player pastes the answer of the AI, THE SYSTEM SHALL read the part in the asked form, check it, and show it as the analysis of these two teams.
- **Rationale:** The boss, 2026-12-29: "The answer (JSON) is imported and shown in a new tab 'AI analysis'".
- **Scenarios:**
  - **S1** Given an answer with text before and after the asked part, or with the part in a code block, then only the part is read and the rest is left out, also when the text around it has single braces.
  - **S2** Given an answer that is not complete, has another form, or lacks a list that was asked for, then the page says in plain words what is missing, keeps the pasted text and stores nothing.
  - **S3** Given a champion the game does not have, then its row says so instead of showing a picture, and the rest is shown.
  - **S4** Given an answer longer than 100,000 characters, then it is refused with this reason.
  - **S5** Given anything in the answer that looks like a link, a page or a program, then it is shown as plain text and never opened or run.
  - **S6** Given an older analysis of the same two teams, then the new one stands first and the older one stays, up to five.
  - **S7** Given the prompt itself is pasted, then the page says that this is the prompt and not the answer, and stores nothing; given the whole chat, prompt and answer, then the answer is read.

### ASK-004 The analysis beside our numbers
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** THE SYSTEM SHALL show the analysis with a mark that an AI wrote it, and beside each champion what the stored matches say about it.
- **Rationale:** An AI sounds sure even when it is wrong; with the number beside it, everybody sees at once what to trust. ADR-0005: maths decides, AI explains.
- **Scenarios:**
  - **S1** Given an analysis, then its head says that an AI wrote it, on which day, and from how many stored games of the five players of each team.
  - **S2** Given a ban for a champion that nobody of theirs has played in the stored games, then the row says "never played" in words. Given only a substitute of theirs plays it, then the games stand there with the name of the substitute.
  - **S3** Given a ban that the app itself calls worth it, then the row says that the app says so too.
  - **S4** Given a role in the text of the AI, then the name of the player stands there, as SCOUT-047 says, and leads to the profile.
  - **S5** Given new games were loaded since, then the head says how many, and offers a new prompt.
  - **S6** Given the draft advice, the ban list or any other number of the app, then nothing of the analysis goes into it.
  - **S7** Given a role without a player, or a player without stored games, then the row says that there are no data, and not "never played".
  - **S8** Given a number beside a champion, then it says whose games these are.

### ASK-005 Stored on this PC only
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** THE SYSTEM SHALL keep an analysis in the data file of this PC until the player deletes it, and send neither prompt nor answer anywhere.
- **Rationale:** The boss, 2026-12-29: "Stored on this PC only, nothing to share".
- **Scenarios:**
  - **S1** Given an analysis is deleted, then it is gone at once, with "Undo" until the page is left; "Undo" never costs another analysis or the restored one.
  - **S2** Given a team is deleted, then its analyses go with it.
  - **S3** Given the log, then neither the prompt nor the answer is in it, only that one was copied or read, with its length.

## Tried out

2026-12-31, with the prompt of the mockup (invented teams, 4,300 characters): a small and a middle-sized Claude model both answered in exactly the asked form, with two or three options in each list, every champion spelled right, and no number that is not in the prompt. Not tried: assistants of other makers, German, a match with games already played.

## Out of scope

- An AI that comes with the app or is shared, and sending anything without a click (boss, 2026-12-31)
- An AI that looks something up in the app by itself: the next change
- Whether a pasted text really comes from an AI: the app cannot know
