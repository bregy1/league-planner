# Delta of CR-0111

## ADDED

### ASK-014 Look-ups of the AI
- **Status:** approved · **Priority:** MVP · **Since:** CR-0111
- **Requirement:** WHEN an answer of the own AI asks for stored numbers in the form the text describes, THE SYSTEM SHALL send these numbers back by itself and show in the chat what was looked up.
- **Rationale:** The boss, 2027-01-02: "automatic prompt, asking if it requires any number, and if yes that it returns a specific format the app automatically understands". A plain form in the text works with every maker.
- **Scenarios:**
  - **S1** Given a chat about a game or a profile, then the AI can ask for a champion, a matchup, a list of games, one game of it in full, the comparison with the lane opponents in a role, and the profile. In a chat about a team or a match it can ask for all champions of one role of a team.
  - **S2** Given an answer with look-ups, then the chat shows a line for them that names each one, and it unfolds to exactly what was sent back.
  - **S3** Given a look-up that the app does not understand, or for which nothing is stored, then that is what is sent back.
  - **S4** Given four rounds of look-ups for one question, then the last one says that there are no more; what the AI then writes is the answer. One round has five look-ups at most.
  - **S5** Given what is sent back, then ASK-001.S4 holds for it, as for the first text: no name, and no number from OP.GG, Lolalytics or metabot.gg.
  - **S6** Given "Cancel" while the AI looks something up, then the question goes back into the field, and its look-ups are gone with it. Given a fault after a look-up, then "Try again" goes on from there.
  - **S7** Given the tokens of a chat, then those of its look-ups are counted as well.
- **Depends on:** ASK-009, ASK-010

### ASK-015 The review of a game
- **Status:** approved · **Priority:** MVP · **Since:** CR-0111
- **Requirement:** WHEN a chat is about a game, THE SYSTEM SHALL tell the AI in the text how a review of it is built, and offer the review as the first question.
- **Rationale:** The boss, 2027-01-02: "I like this a bit more guided. Ideally it gives a general analysis of the game, in very simple terms".
- **Scenarios:**
  - **S1** Given the text about a game, then it asks for these points in this order, each with a bold title and one or two simple sentences: why it was won or lost, the lanes, the turning point, how well my pick fit, a pick that was exceptionally good, roaming and tempo, and one thing to work on.
  - **S2** Given a point about which the data says nothing, then the AI is told to say so in a few words and not to guess.
  - **S3** Given any chat with data, then the AI is told to end each answer with up to three questions that go on from there and that the data or a look-up can answer.
  - **S4** Given a question for something else, then the AI is told to answer only that.
- **Depends on:** ASK-010, ASK-011, GAME-005, GAME-008

## MODIFIED

### ASK-009 Chat with the own AI
- **Status:** approved · **Priority:** MVP · **Since:** CR-0101
- **Requirement:** WHEN the player sends a question on SCR-ai, THE SYSTEM SHALL send the whole chat with this question to the own AI and show the answer below it.
- **Rationale:** The boss, 2027-01-01: "similar made like the Claude interface … it can be chatted directly".
- **Scenarios:**
  - **S1** Given a question was sent with "Send" or Enter (Shift and Enter begin a new line), then it stands in the chat at once, the page says that the AI is writing and for how long, and "Cancel" stops it; the question then stands in the field again and is out of the chat, and a chat with no other question is gone.
  - **S2** Given an answer, then it stands below the question with the mark that an AI wrote it, the model and the time; paragraphs, lists and bold words are shown as such, and a link, a page or a program in it is plain text.
  - **S3** Given another question in the same chat, then everything before it is sent along unchanged, and the page says how many tokens the whole chat has sent and received so far, when the maker says it.
  - **S4** Given no answer comes, then the page says why in the words of ASK-008.S5, the question is not lost, "Try again" sends it once more, and "Change the question" puts it back into the field. The same holds for a question that had no answer yet when the app was closed.
  - **S5** Given the answer was cut off because it is too long, then what came is shown, and it is said that it ends early.
  - **S6** Given the page is left while the AI writes, then the answer is stored all the same and stands there later; what ASK-008.S7 says holds for a chat as well.
  - **S7** Given a question with a known name of a player, an account or a team, then the words of ASK-001.S8 are sent and shown in its place; in a game these are also the names its ten players had then, and the tag behind a name goes with it.
  - **S8** Given an answer that ends with questions to go on with, then up to three of them stand below it as buttons and not in its text; a click sends one. They go when the next question is asked.
- **Depends on:** ASK-007, ASK-008

### ASK-010 What a chat is about
- **Status:** approved · **Priority:** MVP · **Since:** CR-0101
- **Requirement:** WHEN a new chat is about my profile, a player, a game, a team or a match, THE SYSTEM SHALL put one text with the stored numbers about it before the first question.
- **Rationale:** The boss, 2027-01-01: "Make a standardised data export which can be sent along". One form for all, so that the AI always reads the same headings.
- **Scenarios:**
  - **S1** Given a game, then the text has the queue, the length and the result, for all ten players role, champion, score, gold, CS, damage, damage taken and vision, and what is usual for me with this champion. Given its minutes are stored, then also the lead of my team and of my lane in gold every five minutes; without them it says that they are not known. What no table has follows as one piece of JSON: the lanes at 15 minutes, the three biggest swings of gold, the lead of my lane in gold, CS and XP, the objectives and bans of both teams, and every kill with its time, its place and who was in it, as far as each is stored.
  - **S2** Given a profile, then the text has the chosen period and queue, games and win rate, the rank in solo queue, the roles, the champions played most, what goes better and worse than at the lane opponents in the role played most, and the last ten games.
  - **S3** Given a team, then the text has for each role the champions played most with games, win rate and games of the last 14 days, and their labels.
  - **S4** Given a match, then the text has both teams as in S3 and what ASK-001.S2 and ASK-001.S3 say about our results and the games already played.
  - **S5** Given any such text, then ASK-001.S4 holds for it: no name of a player, an account or a team, and no number from OP.GG, Lolalytics or metabot.gg or worked out with one.
  - **S6** Given a new chat, then the text can be read in full before anything is sent, with its length, and a chat shows with its first question exactly the text that was sent.
  - **S7** Given "Nothing", then only the question is sent, with the rules for the answer and without look-ups.
  - **S8** Given something that has no stored games or was deleted, or a match without an own team, then the page says so instead of a text, and the question can still be asked about nothing.
- **Depends on:** ASK-001, GAME-001, STAT-003, STAT-040

### ASK-011 Ask from where the numbers are
- **Status:** approved · **Priority:** MVP · **Since:** CR-0101
- **Requirement:** WHEN the player chooses "Ask AI" on a game, a profile, a team, a match or Face-off, THE SYSTEM SHALL open a new chat about it in a tab, with a question already written.
- **Rationale:** The boss, 2027-01-01: "Whenever clicked on that, a new tab opens with the AI section, with the prompt already filled in … nice prompts for analysing certain parts".
- **Scenarios:**
  - **S1** Given "Ask AI" was chosen, then nothing was sent yet, and the question can be changed.
  - **S2** Given a new chat, then three questions that fit what it is about are offered, and a click writes one of them into the field. For a game the first one asks for the review of ASK-015.
  - **S3** Given a profile with other filters than the first ones, then the text is about what the page shows.
  - **S4** Given a tab about the same thing exists already, then it is shown and not opened twice. The tab has only this one chat, with "New chat" for another about the same; the chat stands in the list of SCR-ai as well.
  - **S5** Given Face-off, then the chat is about these two teams as they are lined up there, and the part "AI analysis" stays as it is.
- **Depends on:** ASK-010, SCOUT-023, SET-034

### ASK-012 The chats are kept
- **Status:** approved · **Priority:** MVP · **Since:** CR-0101
- **Requirement:** THE SYSTEM SHALL list all chats on SCR-ai below each other by day, the newest first, and keep them in the data file of this PC until the player deletes them.
- **Rationale:** The boss, 2027-01-01: "we have a history of chats, just listed below each other with date".
- **Scenarios:**
  - **S1** Given a chat, then its row says its first question, what it is about and the time of its last question; a click opens it, and it goes on with the next question. Chats about the same game stand together under one head with both champions, the score, won or lost and the day of the game, at the place of the newest of them.
  - **S2** Given "Ask AI" in the sidebar of either area, then the page opens with the chat that was open last, or with a new one.
  - **S3** Given a chat is deleted, then it is gone at once, with "Undo" until the page is left.
  - **S4** Given chats, then neither the shared database nor the log has anything of them; the log says only that something was sent or read, and how long it was.
  - **S5** Given another own AI or another model was chosen since, then an old chat goes on with the new one, and each answer says which one wrote it.
  - **S6** Given a game with chats, then its page lists them, the newest first, and a click opens the chat in a tab.
- **Depends on:** ASK-005, ASK-009

### ASK-013 Without an own AI
- **Status:** approved · **Priority:** MVP · **Since:** CR-0101
- **Requirement:** WHILE no own AI is connected, THE SYSTEM SHALL offer on SCR-ai to copy the text of a new chat with its question, and lead to the settings.
- **Rationale:** ADR-0012: who has no key keeps copy and paste.
- **Scenarios:**
  - **S1** Given no own AI, then the page says in two sentences what one is good for and what it costs, with "Connect in the settings"; "Send" cannot be pressed.
  - **S2** Given "Copy text", then the text that would be sent is in the clipboard, and the page says so; with an own AI the button is there as well. The part about look-ups is left out, because in another place nobody answers them.
  - **S3** Given old chats and no own AI any more, then they can still be read and deleted.
- **Depends on:** ASK-007, ASK-010
