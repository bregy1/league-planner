# Delta of CR-0119

## MODIFIED

### GAME-006 Load the minutes of one game
- **Status:** approved · **Priority:** Later · **Since:** —
- **Requirement:** WHEN a game that does not have its minutes stored is shown with "Both teams" or "Over time" for half a second, THE SYSTEM SHALL fetch them from Riot with one request.
- **Rationale:** Since 2027-01-02 the lanes at 15 minutes are part of the first look at a game, and a button before them would hide what was asked for. They still cost a request, so a game that is only passed by is not asked for. Only those of this season are loaded beforehand (ACC-014).
- **Scenarios:**
  - **S1** Given such a game, when it is opened, then one request is sent by itself, a line says that Riot is asked, and everything else can be read meanwhile.
  - **S2** Given Riot has answered, then the lanes and the graph are there, and the next time without a request.
  - **S3** Given no Riot key, then nothing is asked, and the line says that it needs one.
  - **S4** Given Riot has the minutes of this game no longer, then the line says so, and it is not asked again, also after a restart.
  - **S5** Given Riot does not answer, then the line says so, with a button to try again, and it is not asked again by itself.
  - **S6** Given "Older" or "Newer" is pressed several times in a row, then only the game that stays is asked for.
  - **S7** Given minutes that are stored without kills or without objectives, as all from before this, when "Over time" is shown for half a second, then the line and the moments are there at once, and Riot is asked for the rest with one request. Given Riot has none or the answer cannot be read, then it is not asked again for this game.

### ASK-010 What a chat is about
- **Status:** approved · **Priority:** MVP · **Since:** CR-0101
- **Requirement:** WHEN a new chat is about my profile, a player, a game, a team or a match, THE SYSTEM SHALL put one text with the stored numbers about it before the first question.
- **Rationale:** The boss, 2027-01-01: "Make a standardised data export which can be sent along". One form for all, so that the AI always reads the same headings.
- **Scenarios:**
  - **S1** Given a game, then the text has the queue, the length and the result, for all ten players role, champion, score, gold, CS, damage, damage taken and vision, and what is usual for me with this champion. Given its minutes are stored, then also the lead of my team and of my lane in gold every five minutes; without them it says that they are not known. What no table has follows as one piece of JSON: the lanes at 15 minutes, the moments of GAME-010 with their gold, their chance to win before and after and what fell in them, the lead of my lane in gold, CS and XP, the objectives of both teams, with the time of each that is known, their bans, and every kill with its time, its place and who was in it, as far as each is stored.
  - **S2** Given a profile, then the text has the chosen period and queue, games and win rate, the rank in solo queue, the roles, the champions played most, what goes better and worse than at the lane opponents in the role played most, and the last ten games.
  - **S3** Given a team, then the text has for each role the champions played most with games, win rate and games of the last 14 days, and their labels.
  - **S4** Given a match, then the text has both teams as in S3 and what ASK-001.S2 and ASK-001.S3 say about our results and the games already played.
  - **S5** Given any such text, then ASK-001.S4 holds for it: no name of a player, an account or a team, and no number from OP.GG, Lolalytics or metabot.gg or worked out with one.
  - **S6** Given a new chat, then the text can be read in full before anything is sent, with its length, and a chat shows with its first question exactly the text that was sent.
  - **S7** Given "Nothing", then only the question is sent, with the rules for the answer and without look-ups.
  - **S8** Given something that has no stored games or was deleted, or a match without an own team, then the page says so instead of a text, and the question can still be asked about nothing.
- **Depends on:** ASK-001, GAME-001, STAT-003, STAT-040

### SET-018 Maths
- **Status:** approved · **Priority:** MVP · **Since:** CR-0046
- **Requirement:** THE SYSTEM SHALL explain on the page SCR-docs, in the section "Maths", how it works out the champion pool, counters, blind picks, the gaps in the pool, bans, the pick advice, lanes, synergies, strengths, the numbers of one game, the moments that decided it, the tournament stats, the page "Unranked", the live game and the reality check, each with the question it answers, the formula in words, one worked example, and what the number does not know.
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
  - **S9** Given the topic "One game", then the example goes from the numbers of one game to per minute, share of the team and kill participation, then to what is usual and how far this game is from it, and last to the lead of the team at one minute.
  - **S10** Given the topic "One game", then one line says how the LP of a game are worked out, and when several games share one number.
  - **S11** Given the topic "Tournament stats", then the example goes from one lane at 15 minutes to all games of a team, its drakes, its record with and without the first Baron, and on to what makes a splitpush and a hypercarry; every limit and every usual value stands among the fixed numbers.
  - **S12** Given the topic "Reality check", then the example goes from the counted games to their average length, and on to the games and hours that the mastery points suggest; it says that the points per game are a rough figure, and that the time spent dead in Arena is left out.
  - **S13** Given the topic "Unranked", then the example goes from the time in the three modes to its share beside ranked, a label in ARAM, and the upper half and average place in Arena with the place in the middle.
  - **S14** Given the topic "Live game", then the example goes from the spells and play rates of one player to the lane, and on to the call for a matchup and the labels, each with its limit.
  - **S15** Given the topic "Deciding moments", then the example goes from the lead and the minute to the chance to win before and after one moment, and on to what the moment was worth; it says how well the chance held on games it was not made from.

## ADDED

### GAME-010 The moments that decided it
- **Status:** approved · **Priority:** Later · **Since:** CR-0119
- **Requirement:** WHEN the minutes of a game with lanes are shown over time, THE SYSTEM SHALL list up to five moments that changed my team's chance to win the most, in the order they happened.
- **Rationale:** The boss, 2027-01-02: "a table with most important moments where most gold swapped". Ordered by the chance and not by the gold alone: in only 44% of 894 games the moment with the most gold is the one that changed the most.
- **Scenarios:**
  - **S1** Given a game, then a moment is one to three minutes long, counts from 10 points of chance on, and none overlaps with another; a minute at its edge belongs to it only if it brought at least a fifth of the change.
  - **S2** Given a moment, then its line says from when to when, with "end" for one that the game ends with, kills against kills, where at least half of them fell if no other place had as many, the objectives taken, the gold my team gained or lost, the lead after it, and the chance to win before and after.
  - **S3** Given the moments, then each has its number on the line of the graph as well, for gold, XP and CS, teams and lane alike; when a moment or its number is pointed at, both are marked.
  - **S4** Given the first two minutes, then nothing in them is a moment.
  - **S5** Given no change of 10 points, then one sentence says that no moment stands out.
  - **S6** Given a game without lanes, such as ARAM, then there are no moments, because the chance was measured on Summoner's Rift.
  - **S7** Given the game of somebody else, then everything is from the view of this player's team.
- **Depends on:** GAME-005, GAME-006

### GAME-011 Where the snowball began
- **Status:** approved · **Priority:** Later · **Since:** CR-0119
- **Requirement:** THE SYSTEM SHALL say above the moments from which minute on the winner was ahead in gold to the end.
- **Rationale:** The boss, 2027-01-02: "or beginning of snowballing etc."
- **Scenarios:**
  - **S1** Given the lead changed sides for the last time at minute 16, then the sentence names minute 16, and a moment that has this minute in it carries the label "Snowball".
  - **S2** Given the winner was ahead from minute 3 or earlier, then the sentence says that they were ahead from the start, and no moment has the label.
  - **S3** Given the winner was behind in gold at the end, then the sentence says so, and no moment has the label.
  - **S4** Given the loser once had a chance of 75% or more, then a second sentence names the highest one and its minute: as thrown when I lost, as a comeback when I won.
  - **S5** Given a remake or a game without a winner, then there is no sentence.
- **Depends on:** GAME-010

### GAME-012 What happened in a moment
- **Status:** approved · **Priority:** Later · **Since:** CR-0119
- **Requirement:** WHEN a moment is opened, THE SYSTEM SHALL list its kills and objectives in the order they happened.
- **Rationale:** The boss, 2027-01-02: "breakpoint fight at baron or drake, where one team got a lot after in short time". Which fight it was is seen from who died first and what fell after it.
- **Scenarios:**
  - **S1** Given a kill, then it has its time, who killed with how many helpers, who died and the place, with pictures, and mine are marked.
  - **S2** Given a drake, Baron, herald, voidgrubs, a turret or an inhibitor, then it has its time and the colour of the team that took it; several voidgrubs in one go are one line.
  - **S3** Given objectives whose number for a team is not the one Riot gives for the whole game, then this kind is left out, here, in the line of the moment and for an AI.
  - **S4** Given the kills are not known, then the lines of the moments have gold and chance, and one sentence says what is missing and why: no key, no answer with "Try again", or that Riot has none.
  - **S5** Given one is open, when another one is opened, then both are; another game starts with all closed.
- **Depends on:** GAME-010

### GAME-013 The chance to win from gold
- **Status:** approved · **Priority:** Later · **Since:** CR-0119
- **Requirement:** THE SYSTEM SHALL work out the chance to win at a minute from the lead in team gold and the minute alone.
- **Rationale:** A tested formula that can be explained is the core of the app (boss, 2026-12-29). Measured on 894 games with 10 held-out parts: of the games it gave 75%, 72% were won, of those at 95%, 94%.
- **Scenarios:**
  - **S1** Given the same gold, then the chance is 50%; given the sides are swapped, then both chances are 100% together.
  - **S2** Given a lead of 2,000, then it is 77% at minute 8 and 66% at minute 30.
  - **S3** Given the chance, then the page says in one line that it knows only gold and time, and links to the topic in Maths.
