# CR-0051 AI analysis of the two teams

- **Type:** baseline · **Status:** verified · **Opened:** 2026-12-31
- **Intent:** Face-off gets a part "AI analysis": the app writes a prompt with both teams, the player gives it to any AI and pastes the answer, and the app shows it beside the stored results.

## Why

The boss, 2026-12-29: no AI built in, "Export to prompt" with the data of the teams, what the AI shall do, and the format of the answer; "The answer (JSON) is imported and shown in a new tab 'AI analysis'. Stored on this PC only, nothing to share."

Preview: `design/mockups/ai-analysis.html`. The prompt was tried on two models, both answered in the asked form (`product/ai-analysis.md`, "Tried out").

## Scope

ASK-001 to ASK-005.

## Out of scope

- An AI in the app, a key for one, sending by itself
- The four other parts of Face-off (CR-0039), which wait for the boss

## Regression guards

- ADR-0003: no number of OP.GG or Lolalytics, or worked out with one, SHALL ever be in the prompt.
- NFR-PRIV-001, NFR-SEC-001: the app SHALL CONTINUE TO send nothing but the known requests to the known sources.
- DRAFT-012, DRAFT-013, SCOUT-015: advice and bans SHALL CONTINUE TO be the same, with and without an analysis.
- ACC-013: the log SHALL CONTINUE TO name nobody.

## Risks

- The answer of an AI is text from outside. It is checked by its form and shown as plain text only.
- Assistants of other makers and German prompts are not tried yet.

## Other spec updates

- `design/screens.md`: the part on SCR-facts with its states. `tech/architecture.md`: the table `ai_analysis`. `features.md`: ASK.

## History

- 2026-12-31 opened and approved: the boss asked for it on 2026-12-29 and wants the work to go on overnight; they look at it in the running app
- 2026-12-31 verified
