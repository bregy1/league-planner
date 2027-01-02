# Delta of CR-0108

## MODIFIED

### ASK-006 The prompt is seen
- **Status:** approved · **Priority:** MVP · **Since:** CR-0057
- **Requirement:** WHILE a prompt can be made, THE SYSTEM SHALL show it on the part "AI analysis" as a document with a symbol, its length, the number of games behind it and its first lines.
- **Rationale:** The boss, 2026-12-31: "I want to see more clear that something was generated, some sort of icon or preview text or whatever. The copy button stays."
- **Scenarios:**
  - **S1** Given two teams, then the document is there without a click, and the whole text opens and closes in it; with an own AI it stands folded below the button, under "What is sent".
  - **S2** Given a question is ticked or typed, then the document follows and says for a moment that it is new.
  - **S3** Given "Copy prompt", then the document says that it was copied and what to do next.
  - **S4** Given an analysis, then the symbol for "written by an AI" stands at its head, at every list in it and at its entry under "Earlier".
- **Depends on:** ASK-001

### ASK-008 Ask the own AI
- **Status:** approved · **Priority:** MVP · **Since:** CR-0060
- **Requirement:** WHEN the player presses "Analyse" on the part "AI analysis", THE SYSTEM SHALL send the shown prompt to the own AI and read the answer by the rules of ASK-003.
- **Rationale:** The boss, 2026-12-31: "he can connect his AI directly". 2027-01-02: "if AI is connected it directly asked without the user needing to copy prompt, we keep as fallback".
- **Scenarios:**
  - **S1** Given an own AI is connected, then the part is one box with the questions and the one button "Analyse", which names the model; what is sent and the way with another AI (copy the prompt, paste the answer) are folded below it. Without one there is the prompt with "Copy prompt" as before and a quiet hint that leads to the settings. It never asks by itself.
  - **S2** Given it was pressed, then exactly the text that is shown is sent, once, and nothing else; the page says that the AI is writing, for how long, and offers "Cancel".
  - **S3** Given an answer in the asked form, then the analysis opens and is stored as after pasting, with the name of the model at its head.
  - **S4** Given an answer in another form, then it stands in the field for the answer with what is missing, unfolded, so that nothing that was paid for is lost.
  - **S5** Given the key is refused, the model is not known, there is no credit left, the limit is reached, the AI declines, the answer was cut off, or nothing comes for five minutes, then the page says which of these it was in plain words, and the way with another AI opens.
  - **S6** Given the page is left meanwhile, then the answer is stored all the same, and the part shows it when it is opened again.
  - **S7** Given the AI is writing, when the player changes the storage folder or presses "Restart" for an update, then the app first says that the AI is still writing and that its answer would be lost; the player goes on or waits. Closing the app asks nothing.
- **Depends on:** ASK-001, ASK-003, ASK-007
