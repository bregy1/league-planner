# Delta of CR-0113

## MODIFIED

### REAL-001 Worked out by a click
- **Status:** approved · **Priority:** Later · **Since:** —
- **Requirement:** WHEN the player chooses "Work it out" on SCR-reality, THE SYSTEM SHALL work out everything that the chapters of REAL-005 show from the stored games for each own account, ticked or not, and keep it with the time until the next click.
- **Rationale:** The boss, 2026-12-29: "It is something which can be calculated by manual click, and is not always updated automatically. So it shows the last updated at time". And on 2026-12-31: "it calculates always for all but we can still see the data for a single account".
- **Scenarios:**
  - **S1** Given the first visit, then the page says what it does, shows no number and offers the button.
  - **S2** Given a result, then it says when it was worked out, from how many games of the ticked accounts and from which day on.
  - **S3** Given games that were loaded after the last click, then the numbers stay as they are, and the page says how many games are new.
  - **S4** Given a restart of the app, then the last result is still there.
  - **S5** Given it is being worked out, then the page says how far it is, and every other page can be used as always.
  - **S6** Given no stored game, then the page says so and leads to the accounts.
  - **S7** Given no connection and no key, then everything works: Riot is never asked.
  - **S8** Given a stored game that cannot be read, then it is left out, and the others count.
  - **S9** Given a result and another account is ticked or unticked, then the numbers follow at once, without a new click.
  - **S10** Given a result that an older version of the app kept, then the page is as on the first visit.

### REAL-002 The numbers
- **Status:** approved · **Priority:** Later · **Since:** —
- **Requirement:** THE SYSTEM SHALL count on SCR-reality every stored finished game of the ticked own accounts, whatever its mode, and add up the numbers of the table below, with the most in one game where the table asks for it.
- **Rationale:** The boss, 2026-12-29: "an overview like pentakills, game time estimate, deaths, kills, turrets destroyed, gold collected, whatever makes sense and is a reality check". And on 2027-01-02: "make sure to use all games available".
- **Scenarios:**
  - **S1** Given games of 30 and 45 minutes on two own accounts, both ticked, then the time played is 1 hour 15 minutes.
  - **S2** Given a remake, a game Riot broke off, or a game of a team that no own account played, then it does not count.
  - **S3** Given two own accounts in the same game, both ticked, then the time counts once and everything else for both.
  - **S4** Given a number that Riot did not send for a game, then this game adds nothing to it; given no game with this number, then it is not shown.
  - **S5** Given a duration, then it is written in days, hours and minutes, the two largest of them that are not zero.
  - **S6** Given two own accounts and only one is ticked, then the numbers are those of this one alone, also from a game in which both played.
  - **S7** Given a ticked account without a game in the result, then it adds nothing; given that no ticked account has one, then the page says so and shows no number.
  - **S8** Given a normal, ARAM, Arena, Clash or custom game, then it counts here, and still in no other statistic of the app.
  - **S9** Given a game of Arena, then its time spent dead is left out, because Riot's number there is often longer than the game itself; everything else of it counts.

| Number | Most in one game | From Riot's answer |
|---|---|---|
| Time in the game | yes, the longest | duration of the game |
| Time spent dead, without Arena | yes | `totalTimeSpentDead` |
| Deaths | yes | `deaths` |
| Kills, assists | yes, kills | `kills`, `assists` |
| Double, triple, quadra and pentakills | no | `doubleKills` to `pentaKills` |
| Solo kills, kills while outnumbered | no | `soloKills`, `outnumberedKills` |
| Got away with less than ten health | no | `survivedSingleDigitHpCount` |
| Abilities, by key Q, W, E and R | yes, Q and all together | `spell1Casts` to `spell4Casts` |
| Summoner spells, by key D and F, and Flash | no | `summoner1Casts`, `summoner2Casts` with their ids |
| Skillshots dodged and hit | no | `skillshotsDodged`, `skillshotsHit` |
| Turrets destroyed | yes | `turretKills` |
| Gold earned | yes | `goldEarned` |
| Minions and monsters killed | yes | `totalMinionsKilled`, `neutralMinionsKilled` |
| Damage to champions | yes | `totalDamageDealtToChampions` |
| Wards placed, control wards bought | no | `wardsPlaced`, `visionWardsBoughtInGame` |
| Dragons, barons and heralds stolen | no | `objectivesStolen` |
| Pings: enemy missing, on my way, get back, assist me | yes, enemy missing | `enemyMissingPings`, `onMyWayPings`, `getBackPings`, `assistMePings` |
| Games given up | no | lost games with `gameEndedInSurrender` |

### REAL-003 Funny texts
- **Status:** approved · **Priority:** Later · **Since:** —
- **Requirement:** THE SYSTEM SHALL write one short funny sentence beside the large number of each chapter and beside each number of the chapter "Everything", chosen by the size of the number.
- **Rationale:** The boss, 2026-12-29: "It should add funny texts to it, like for deaths and things". And on 2027-01-02: "a fun and very eye opening experience … NO negative".
- **Scenarios:**
  - **S1** Given a number of REAL-002, then there are at least three sizes with at least two sentences each; the size decides which, and the time of the click which of them.
  - **S2** Given the same result, then the sentences stay the same until the next click.
  - **S3** Given a sentence that compares, such as "that is 14 working days", then the comparison is worked out from the number and is right.
  - **S4** Given the sentences, then they laugh about the game and with the player: nothing about the body, illness, origin or other people, and no name of a real person or company.
  - **S5** Given English or German, then every sentence is there in both, and each is written for its language instead of translated word by word.
  - **S6** Given any sentence and any number of this page, then nothing says that it was too much, that the time was lost or what could have been done instead, and no number or picture is red.

### REAL-004 What the numbers leave out
- **Status:** approved · **Priority:** Later · **Since:** —
- **Requirement:** THE SYSTEM SHALL say on SCR-reality which accounts the numbers are from and since when, and that Riot may have more games.
- **Rationale:** The boss, 2026-12-31: "it is not clear if it is data of ALL accounts or just the one selected". The games before are guessed in a chapter of their own (REAL-011).
- **Scenarios:**
  - **S1** Given a result, then the head of the page says it, in every chapter.
  - **S2** Given all own accounts are ticked, then it says "all 4 accounts"; given some of them, then their names, and from the fourth one on how many more.
  - **S3** Given two own accounts with the same name, then their tags tell them apart.

### SET-018 Maths
- **Status:** approved · **Priority:** MVP · **Since:** CR-0046
- **Requirement:** THE SYSTEM SHALL explain on the page SCR-docs, in the section "Maths", how it works out the champion pool, counters, blind picks, the gaps in the pool, bans, the pick advice, lanes, synergies, strengths, the numbers of one game, the tournament stats and the reality check, each with the question it answers, the formula in words, one worked example, and what the number does not know.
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

### ACC-017 Load normals when asked for
- **Status:** approved · **Priority:** MVP · **Since:** CR-0059
- **Requirement:** WHEN the player chooses to load normals for a profile, THE SYSTEM SHALL load the newest 100 normal, ARAM and Arena games of each ticked account, or all that Riot still has, after everything that counts.
- **Rationale:** The boss, 2026-12-31: "or offers to load it, with hints that it might take a while". All of them are for the reality check (REAL-012).
- **Scenarios:**
  - **S1** Given none is stored, then the list offers "Load normals" with the number of games and about how many minutes it takes, and says why (Riot allows only so many questions).
  - **S2** Given it is running, then the list says how many are there, new ones appear by themselves, and it can be stopped.
  - **S3** Given ranked games are still to come, then these are loaded first.
  - **S4** Given the 100 are there, then "Load 100 more" follows, as long as Riot has more.
  - **S5** Given an account whose normals were loaded once, when it is updated, then only its new ones are loaded with it.
  - **S6** Given no Riot key, then the list says that a key is needed.
  - **S7** Given all were asked for, then first all lists are read, and only then the number of games is said.
  - **S8** Given all were listed once, when the account is updated, then the lists are read only as far as there is something new.
- **Depends on:** ACC-009

## ADDED

### REAL-005 Chapters
- **Status:** approved · **Priority:** Later · **Since:** CR-0113
- **Requirement:** THE SYSTEM SHALL show a result on SCR-reality as chapters, one at a time, each with one large number, its sentence, one large picture and a few further numbers.
- **Rationale:** The boss, 2027-01-02: "make the page bigger, make sections like in the docs, use space for some bigger things, show graphics".
- **Scenarios:**
  - **S1** Given a result, then the chapters are in this order: your time, your champions, kills, your hands, gold, people, question marks, your hour, everything, best of, since the beginning. The list of them stands at the left, in a narrow window as numbers above.
  - **S2** Given a chapter that was not opened yet since the last click, then the list shows "?" in place of its result; once opened, its result.
  - **S3** Given a chapter, then a button leads to the next one and says its name; from the last one it leads to the first.
  - **S4** Given a chapter is opened the first time, then its number counts up and its picture builds itself up once; given the system asks for less motion, then everything stands there at once.
  - **S5** Given a chapter without anything to show, such as question marks when Riot never sent them, then it is not in the list.
  - **S6** Given a chapter is opened with the keyboard or a screen reader, then its heading gets the focus, and each picture has a text that says what it shows.
  - **S7** Given a window of 960 × 600, then the way to the next chapter is always visible.

### REAL-006 Time by mode
- **Status:** approved · **Priority:** Later · **Since:** CR-0113
- **Requirement:** THE SYSTEM SHALL show the time in the game as squares of equal time, coloured by mode, with the hours and games of each mode beside it.
- **Rationale:** The boss, 2027-01-02: "say so many hours of aram, so many hours normal, so many hours total playtime".
- **Scenarios:**
  - **S1** Given the modes, then they are: ranked solo, ranked flex, team games (tournament codes, Clash and Ranked 5s), normals, ARAM, Arena and other modes; one without a game is left out.
  - **S2** Given less than 60 hours, then a square is ten minutes; given up to 1,800 hours, an hour; above, ten hours. The page says which, and there are 24 squares in a column.
  - **S3** Given squares of one hour, then the page says from 1 January, midnight, until when it would take without a pause.
  - **S4** Given the time spent dead is known, then it stands beside it.

### REAL-007 Pictures that are true
- **Status:** approved · **Priority:** Later · **Since:** CR-0113
- **Requirement:** THE SYSTEM SHALL draw the picture of each chapter to the scale of its numbers.
- **Rationale:** What makes one say "no way!" is that it is real.
- **Scenarios:**
  - **S1** Given the champions, then the area of each of the up to nine pictures is as large as its share of their hours, and the page says how many more champions there are and their hours together.
  - **S2** Given the kills, then pentas, quadras, triples and doubles stand on each other, and above them the last up to four pentas with champion and day; given no penta, then an empty place is reserved for the first one.
  - **S3** Given the keys Q, W, E, R, D and F, then each is filled as far as its share of the one pressed most.
  - **S4** Given the gold, then a tower shows all Long Swords it would have bought, one metre each, beside up to four landmarks at the same scale.
  - **S5** Given the people and the question marks, then one figure or mark stands for 1, 2, 5, 10, 20, 50 or 100, so that there are never more than 1,500, and the page says for how many.

### REAL-008 Your hour
- **Status:** approved · **Priority:** Later · **Since:** CR-0113
- **Requirement:** THE SYSTEM SHALL show when the ticked accounts play, as hours by weekday and time of day, with the largest of them as the number of the chapter.
- **Rationale:** Nobody knows this about themselves.
- **Scenarios:**
  - **S1** Given a game from 20:50 to 21:20, then 10 minutes count for 20:00 and 20 minutes for 21:00, by the clock of the PC.
  - **S2** Given fewer than 50 games, then the day has four parts (night, morning, afternoon, evening) instead of 24 hours.
  - **S3** Given days with games, then the page says on how many days there was one, the day with the most games with its time, and the longest row of days with a game.
  - **S4** Given games that began between midnight and 5:00, then it says how many.

### REAL-009 People
- **Status:** approved · **Priority:** Later · **Since:** CR-0113
- **Requirement:** THE SYSTEM SHALL show with how many different people the ticked accounts were in a game, how many of them more than once and ten times or more, and the most games with the same person.
- **Rationale:** Thousands of strangers, and a few who were always there.
- **Scenarios:**
  - **S1** Given a game, then everybody in it but the own accounts counts, on both sides; bots do not.
  - **S2** Given a game in which Riot names nobody, then it adds no people.
  - **S3** Given the person met most, then the page says in how many games, and never who it is.
  - **S4** Given the kept result, then it holds only fingerprints of the names.

### REAL-010 Best of
- **Status:** approved · **Priority:** Later · **Since:** CR-0113
- **Requirement:** THE SYSTEM SHALL show the longest game and the most kills, damage, minions, abilities and question marks in one game, and the most deaths in a game that was won, each with champion, mode and day.
- **Rationale:** It ends on pride.
- **Scenarios:**
  - **S1** Given a best of, then it opens this game in a tab; one of Arena cannot be opened, because it has no two teams (GAME-001.S5).
  - **S2** Given one whose number is zero or not known, then it is left out.
  - **S3** Given Arena, then a game won there does not count for the deaths.

### REAL-011 Since the beginning
- **Status:** approved · **Priority:** Later · **Since:** CR-0113
- **Requirement:** THE SYSTEM SHALL guess the whole time in the game from the mastery points of the ticked accounts, and show it as the last chapter with the counted time inside.
- **Rationale:** The boss asked for a game time estimate (2026-12-29) and for everything there is (2027-01-02). Riot has games for about two years only, but mastery points since 2015.
- **Scenarios:**
  - **S1** Given 600,000 mastery points and games of 30 minutes on average, then the guess is 1,000 games and 500 hours: points ÷ 600 × the average length of the counted games.
  - **S2** Given a guess, then the page calls it one, with "≈", and says how it is made and that mastery counts from 2015.
  - **S3** Given a guess that is not at least a tenth larger than what was counted, or no mastery points, then the chapter says that the app knows the whole story, without a guess.
  - **S4** Given the chapter is opened the first time, then the counted squares fill the picture first, and then the picture moves away until the whole guess is visible.

### REAL-012 Get every game
- **Status:** approved · **Priority:** Later · **Since:** CR-0113
- **Requirement:** WHEN the player chooses "Get them all" on SCR-reality, THE SYSTEM SHALL load every normal, ARAM and Arena game of the ticked accounts that Riot still has.
- **Rationale:** The boss, 2027-01-02: "make sure to use all games available". Ranked games are all loaded anyway (ACC-009).
- **Scenarios:**
  - **S1** Given there may be more, then the first and the last chapter offer it and say that Riot has about two years and that it can take a while.
  - **S2** Given it runs, then it says how many are there and when it is done, and can be stopped; what was loaded stays.
  - **S3** Given all are there, then nothing is offered any more, and the page says how many games are new (REAL-001.S3).
  - **S4** Given no Riot key, then it says that a key is needed.
- **Depends on:** ACC-017
