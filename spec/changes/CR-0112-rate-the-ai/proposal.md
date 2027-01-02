# CR-0112 Rate the AI, and better prompts for all

- **Type:** change · **Status:** verified · **Opened:** 2027-01-02
- **Intent:** the players say which answers of the AI were good and what was missing, and with that the prompts get better for all without a new version of the app.

## Why

The boss, 2027-01-02: "we want a kinda iterative enhancement. Lets store the prompt templates also in global db, Then user can rate the AI answer, and if negative is asked 'what info is missing' or 'what info would you like to know'. Feedback is stored in db and extractable from db in the settings, make a developper section".

## Affected

- ADDED ASK-016, ASK-017, SET-035. MODIFIED TEAM-001 (an older database does not stop the exchange), TEAM-013 (what a code can do with prompts and feedback).

## Regression guards

- ASK-001.S4, ASK-010.S5: nothing that is sent to an AI SHALL CONTINUE TO have a name or a number of OP.GG, Lolalytics or metabot.gg in it, whatever a prompt from the shared database says.
- ASK-012.S4: the shared database SHALL CONTINUE TO have nothing of the chats: no question, no answer, no text that was sent.
- TEAM-001.S3: an app without a code SHALL CONTINUE TO ask nothing online for sharing.
- An app of version 0.2.1 SHALL CONTINUE TO exchange with a database that was brought up to date.

## Impact

- New: `src/core/{prompts,feedback}.ts`, `src/data/feedback.ts`, `src/data/shared/aiTables.ts`, `src/data/shared/ai.ts`, `src/main/{prompts,feedback,shareAi}.ts`, `src/ui/ask/Rate.tsx`, `src/ui/Developer.tsx`. Changed: `src/core/{aiData,ask,chat,lookUps,sharing}.ts`, `src/main/{chats,ask,sharing,main}.ts`, the trial of a code, texts and docs in both languages.
- A third step of the shared tables: two new tables, nothing that is there is touched. The owner has to press "Bring up to date" once. Until then ratings wait on each PC and the prompts are those of the app.
- A migration of the local file: two new tables, and with which prompt a chat or an analysis was made.

## Other spec updates

- `spec/design/screens.md`: SCR-ai, SCR-facts, SCR-settings. `spec/tech/sharing.md`: the two tables, and what a code could do with them.

## History

- 2027-01-02 opened and approved: the boss asked for it
- 2027-01-02 verified
