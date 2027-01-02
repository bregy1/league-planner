# Feedback of 2 January 2027, and everything that is still open

The one list to look at. Nothing in part 1 is built yet: the boss wants it written down first. Tests run only after these changes, not before.

1. [What to change](#1-what-to-change)
2. [Questions for the boss](#2-questions-for-the-boss)
3. [Assumptions to look over](#3-assumptions-to-look-over)
4. [What the boss still has to try](#4-what-the-boss-still-has-to-try)
5. [Order of work](#5-order-of-work)

## 1. What to change

### Updating and settings

- [ ] **Say what an update did.** After "Update" it is not clear what came in. An overview in the settings, with the connections: what was loaded and when, and the address of the shared database without the password.
- [ ] **"Last updated" at the bottom,** in the status bar.
- [ ] **Settings with a small menu** like the docs, every setting in a category. First idea: General, Connections (Riot key, sources, shared database, own AI), Data (folder, save and restore), Updates, Log and developer.
- [ ] **Errors say more.** "Unknown answer" for OP.GG helps nobody: show the HTTP code and the message.
- [ ] **Tell people that a development key is slow,** and that loading takes a while. At the beginning, where the key is entered, and in the docs.

### Sidebar, Solo

- [ ] **Less bloated.** Three boxes, the symbols of one box in one colour, less text:

  | Box | Pages |
  |---|---|
  | 1 | Profile, Strengths, Champion pool |
  | 2 | Counter pick, Blind pick |
  | 3 | Lookup, Live game |

- [ ] **Unranked is no entry of its own.** A button on the profile leads to its page. That page also lists the matches, with an overview for Arena, normals, ARAM and so on. (The boss first put it fourth in box 1 and then wrote this; see question 1.)
- [ ] **"Guests" becomes "Lookup",** with a search symbol.
- [ ] **The reality check moves into the library** and stands there for itself, without links to other pages.

### Reality check

- [ ] **Games under "Best of" do not open.** They are there, but the page says the game cannot be read. Load it, or make it not clickable.

### Page of a game

- [ ] **Win or loss easier to see:** a background colour or a bigger label.
- [ ] **A score for every player, with an MVP,** like OP.GG: a ranking by gold, kills and other things.

### Teams and matches

- [ ] **Enemy teams in categories:** scrim, Alpine League, Prime League.
- [ ] **A search for teams,** for when there are many.
- [ ] **"Scrim" as a choice for a new match,** beside the two leagues.

### Replay files

- [ ] **A replay belongs to its game in the match history.** The boss brings a file later. Once it is loaded, the game there gets a badge such as "Replay stored" and leads to the deeper analysis. Background: `2027-01-02-replay-files.md`.

### What was found out about three of them

**"Best of" is a fault of the app, and every one of these games can be opened.** The reality check keeps Riot's number of the match, but the page of a game looks for the app's own number of the player in it. So it never finds one. Checked in the code and read only in the stored data: all own games are stored in full. The test only looked whether a tab opens, not what is in it.

**OP.GG is not down.** In the log since 30 December, 12 answers could not be used, and each time OP.GG answered again later. The last one was at 13:01 on 2 January, two seconds after a guest was looked up, so most likely the question for the past ranks. At 13:09 it answered again. What exactly was wrong is not in the log, because the app puts five different things under "unknown answer": a wrong address (400 or 404), another code, an answer that is no data, data in another form, and OP.GG's own "error". That is why the code and the message are needed.

**How OP.GG makes its score is not public,** as far as could be found. Its help page cannot be read by a program (403), so this comes only from the summary of a search engine: 0 to 10, MVP for the best of the winners, ACE for the best of the losers, still called a beta, no weights. An own score is the better way anyway: measured on the stored games, compared with the usual numbers of the same role, and tested before it is shown, like everything else here.

## 2. Questions for the boss

The recommendation comes first. Where nothing is answered, questions 1 to 7 are built as recommended. Questions 8 to 14 wait.

### About the new list

| # | Question | Recommended | Otherwise |
|---|---|---|---|
| 1 | Unranked: fourth in the first box, or only a button on the profile? | Only the button, because that came later in the message | Both |
| 2 | "No links" for the reality check: do the games under "Best of" stay clickable? | Yes. They will open, and it is fun to look at them. No other links | Nothing clickable |
| 3 | Where does "Ask AI" stand? It was not in the order | Alone below the three boxes, as today | In box 3 |
| 4 | Where does the score show? | On the page of a game for all ten players, and a small "MVP" in the match history | Only on the page of a game |
| 5 | One category for each enemy team, or several? | One. The import from a league sets it, and it can be changed by hand. Teams without one stand under "Other" | Several, for a league team you also scrim against |
| 6 | Do scrims count in the tournament stats? | No. They are listed, but the numbers stay with real matches | Yes, or with a switch |
| 7 | Who sees the address of the shared database? | Everybody with a code, in the own settings only. Never in the log and never in "Copy for an AI" | Only the owner |

### Older ones

| # | Question | Recommended |
|---|---|---|
| 8 | **Champion select straight from the League client** ("the breaking feature")? It works and only reads, but Riot wants the app to be registered first | Register, then build |
| 9 | **The running game on the PC as a second source** for "Live game"? Riot's service does not find every queue | Decide after one Solo and one Flex game |
| 10 | **German champion names** when the app is German? | Keep the English ones: the AI, the links and the draft use them |
| 11 | **Delete a person** from the shared database for good (TEAM-010)? | Build it before more people join |
| 12 | **Team overview for Discord:** wanted, and as a picture or as text? | No recommendation, it depends on how the team uses Discord |
| 13 | **AI chats in the feedback:** store the chat too when somebody rates an answer? | No. Only the rating and the comment, as today |
| 14 | **Fixed numbers of the maths** changeable for everybody through the shared database? | Later. Nobody has needed it so far |

Ideas without a decision: when do I win (weekday, time, after losses in a row), ready-made champion combinations, Clash history.

Paperwork: may the finished parts from CR-0018 on be merged into the main text of the specification? Nothing changes in the app.

## 3. Assumptions to look over

All of them are in `spec/product/assumptions.md`. These are the ones the boss notices when using the app. No answer means they stay.

| ID | What was assumed |
|---|---|
| A-437 | "Both teams play" a champion from more than 10 games or 30,000 mastery on, over all roles |
| A-439 | The AI may look things up by itself, at most four times for one question |
| A-445 | A tournament game counts for a team when 4 of its entered players took part |
| A-451 | Everybody with a code sees all ratings of AI answers, and whose they are |
| A-452 | The part "Developer" in the settings is there for everybody |
| A-454 | The reality check counts every mode. Nowhere else do normals, ARAM and Arena count |
| A-467 | From the Alpine League only coming matches are taken, not those already played |
| A-477 | "Live game" looks for the game only while its page is open |
| A-478 | The finished match comes in with "Update", not by itself |
| A-483 | A guest is deleted 14 days after the last look, unless "Keep" is on |
| A-484 | 100 ranked games are loaded for a guest. The first real one took 2 minutes and 8 seconds |
| A-487 | Nothing about guests is shared with the team |

Replaced by the new list: A-473 (Unranked as its own entry), A-481 (Live game below Blind pick), A-486 (Guests below Profile). They are rewritten when the change is built.

## 4. What the boss still has to try

### Done on 2 January, as the log shows

- [x] The tables of the shared database brought up to date, 12:48
- [x] The reality check worked out, 12:48
- [x] A guest looked up with the real Riot, 13:01
- [x] The Alpine League in the running app, 13:07: one new match, and the enemy team was created by itself

### With a date

- [ ] **6 January, in the evening: press "Update" once more.** The season ends at 23:59, and afterwards Riot no longer gives the ranks of 2026.
- [ ] **Before the match in the middle of January:** the friends need the new version and their codes.

### Only the boss can try these

- [ ] Live game: one real Solo game and one real Flex game
- [ ] Paste a real Prime League page (there Ctrl+A, Ctrl+C; in the app Ctrl+V)
- [ ] Ask the own AI about a match, and rate the answer
- [ ] Bring a replay file, best of a scrim

### New pages to look at

- [ ] Page of a game: both teams, the map with the lanes, "Over time" with the deciding moments
- [ ] Face-off: "Tournament stats", the filters under "Players", the AI analysis, "Draft preparation"
- [ ] Synergies: the letters S+ to D
- [ ] Blind pick with an empty pool, and "Only my pool" in the counter pick
- [ ] Strengths: the written statements with more weaknesses
- [ ] Docs: "I want to …"

### Easily forgotten

- [ ] Enter stand-ins of old tournament games as substitutes. Games with two or more of them are left out until then
- [ ] Tournament stats: "Load the minutes of 4 games"
- [ ] Unranked: "Get them all" for the older normals, ARAM and Arena. It can take an hour or more
- [ ] Settings: save everything to one file, as a way back
- [ ] Settings: switch on "Always ask me for the Riot key", if wanted
- [ ] Look over the list of anti-dive champions: Alistar, Anivia, Azir, Braum, Cassiopeia, Galio, Gragas, Janna, Lissandra, Lulu, Malzahar, Maokai, Milio, Morgana, Poppy, Renata Glasc, Shen, Syndra, Tahm Kench, Taliyah, Taric, Thresh, Vayne, Veigar, Vex, Xayah, Zilean
- [ ] A code for one friend first. Open the same match on both PCs and enter a pick. Then the codes for the others
- [ ] On the friends' PCs: Smart App Control of Windows blocks the app, because it is not signed
- [ ] The personal key from Riot: requested, no answer yet

## 5. Order of work

1. The two faults: games under "Best of", and errors with code and message.
2. One mockup for the sidebar, the settings with their menu and the top of the page of a game. The boss looks at it before it is built.
3. Sidebar, Lookup, Unranked with its matches, reality check in the library.
4. Settings, what an update did, "last updated", the hint about the key.
5. Win or loss on the page of a game. Then the score, tested on the stored games first.
6. Categories and search for teams, "Scrim" for a match.
7. Replay files, once there is a file.
8. The whole test set and the speed test. Then version 0.3.0.
