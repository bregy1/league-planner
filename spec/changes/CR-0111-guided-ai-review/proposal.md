# CR-0111 A guided review, look-ups, and chats by game

- **Type:** change · **Status:** verified · **Opened:** 2027-01-02
- **Intent:** the AI reviews a game along fixed points, gets the numbers it misses by itself, and its chats stand with their game.

## Why

The boss, 2027-01-02, after the first own question about a match: "i like this a bit more guided … very simple terms … Prepare a prompt which is entered always, after return of that, it should then offer additional more detail questions". On the data: "can we also have automatic prompt, asking if it requires any number … that it returns a specific format the app automatically understands OR we just drop some info about games, some json data". On the list: "the history needs to showcase which chats were related to what game".

## Affected

- ADDED ASK-014, ASK-015. MODIFIED ASK-009 to ASK-013 (CR-0101).

## Regression guards

- ASK-001.S4, ASK-010.S5: nothing that is sent SHALL CONTINUE TO have a name or a number of OP.GG, Lolalytics or metabot.gg in it.
- ASK-011.S1: nothing SHALL CONTINUE TO be sent without a click or Enter; look-ups only answer to a question that was sent.
- ASK-012.S4: neither the log nor the shared database SHALL CONTINUE TO have anything of the chats.

## Impact

- `src/core/{aiData,chat,lookUps,gameFacts}.ts`, `src/main/{chats,lookUps}.ts`, `src/data/{games,chats}.ts`, `src/ui/chat/*`, `src/ui/pages/{AskAi,GamePage}.tsx`, texts in both languages. No new table: a message of the app is one more kind of writer.

## Other spec updates

- `spec/design/screens.md`, SCR-ai and SCR-game.

## History

- 2027-01-02 opened and approved: the boss asked for each part
- 2027-01-02 verified
