# Delta of CR-0060

## ADDED

### ASK-007 Connect an own AI
- **Status:** approved · **Priority:** MVP · **Since:** CR-0060
- **Requirement:** WHERE the player has entered an address, a model and an API key of an AI in the settings, THE SYSTEM SHALL check them, store them encrypted on this PC, and never show the key again.
- **Rationale:** The boss, 2026-12-31: "we never do a shared AI. User has to provide itself."
- **Scenarios:**
  - **S1** Given the section "Own AI" in the settings, then Claude, OpenAI, a program on this PC (such as Ollama) and "Other" can be chosen; the first three fill in the address, and a sentence says that the player pays the maker of the AI and that nothing is sent without a click.
  - **S2** Given "Check and save", then the app asks the address for its list of models with this key, and stores everything only when the key is accepted; the models of the answer are offered for the choice. When the address has no such list, it says so and saves on a second click. OpenRouter shows its list to everybody, so the key is tested there at the address for that; at every other address that is not known, a sentence says that the first question may be what tests the key.
  - **S3** Given a stored key, then only its last four characters are shown, and it can be replaced or removed; the form for a new one begins with the stored address. Removed, everything about the AI is gone from the PC; when that did not work, the page says so.
  - **S4** Given an address that does not begin with https, then it is refused, except on this PC (localhost, 127.0.0.1); a program on this PC needs no key.
  - **S5** Given encryption is not available on the PC, then nothing is stored, and the page says so, also for the choice of a model.
  - **S6** Given the log, an exported file or the data file, then the key is in none of them.
- **Depends on:** NFR-SEC-001

### ASK-008 Ask the own AI
- **Status:** approved · **Priority:** MVP · **Since:** CR-0060
- **Requirement:** WHEN the player presses "Ask my AI" on the part "AI analysis", THE SYSTEM SHALL send the shown prompt to the own AI and read the answer by the rules of ASK-003.
- **Rationale:** The boss, 2026-12-31: "he can connect his AI directly".
- **Scenarios:**
  - **S1** Given an own AI is connected, then "Ask my AI" stands before "Copy prompt" and names the model; without one there is only "Copy prompt" and a quiet hint that leads to the settings.
  - **S2** Given it was pressed, then exactly the text that is shown is sent, once, and nothing else; the page says that the AI is writing, for how long, and offers "Cancel".
  - **S3** Given an answer in the asked form, then the analysis opens and is stored as after pasting, with the name of the model at its head.
  - **S4** Given an answer in another form, then it stands in the field for the answer with what is missing, so that nothing that was paid for is lost.
  - **S5** Given the key is refused, the model is not known, there is no credit left, the limit is reached, the AI declines, the answer was cut off, or nothing comes for five minutes, then the page says which of these it was in plain words, and copy and paste is offered.
  - **S6** Given the page is left meanwhile, then the answer is stored all the same, and the part shows it when it is opened again.
  - **S7** Given the AI is writing, when the player changes the storage folder or presses "Restart" for an update, then the app first says that the AI is still writing and that its answer would be lost; the player goes on or waits. Closing the app asks nothing.
- **Depends on:** ASK-001, ASK-003, ASK-007

## MODIFIED

None.

## REMOVED

None.
