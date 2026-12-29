# Reality check (`REAL`)

How much of my life went into this game? With a wink.

- **Journeys:** none, it is for fun · **Screens:** SCR-reality · **NFRs:** NFR-PERF-001, NFR-OFFL-001, NFR-ACC-001, NFR-INTL-001

## Requirements

### REAL-001 Worked out by a click
- **Status:** approved · **Priority:** Later · **Since:** —
- **Requirement:** WHEN the player chooses "Work it out" on SCR-reality, THE SYSTEM SHALL work out the numbers of REAL-002 from the stored games of all own accounts, and keep them with the time until the next click.
- **Rationale:** The boss, 2026-12-29: "It is something which can be calculated by manual click, and is not always updated automatically. So it shows the last updated at time".
- **Scenarios:**
  - **S1** Given the first visit, then the page says what it does, shows no number and offers the button.
  - **S2** Given a result, then it says when it was worked out, from how many games and from which day on.
  - **S3** Given games that were loaded after the last click, then the numbers stay as they are, and the page says how many games are new.
  - **S4** Given a restart of the app, then the last result is still there.
  - **S5** Given it is being worked out, then the page says how far it is, and every other page can be used as always.
  - **S6** Given no stored game, then the page says so and leads to the accounts.
  - **S7** Given no connection and no key, then everything works: Riot is never asked.
  - **S8** Given a stored game that cannot be read, then it is left out, and the others count.

### REAL-002 The numbers
- **Status:** approved · **Priority:** Later · **Since:** —
- **Requirement:** THE SYSTEM SHALL show on SCR-reality the sums of the table below over all finished ranked games of the own accounts, with the most in one game where the table asks for it.
- **Rationale:** The boss, 2026-12-29: "an overview like pentakills, game time estimate, deaths, kills, turrets destroyed, gold collected, whatever makes sense and is a reality check".
- **Scenarios:**
  - **S1** Given games of 30 and 45 minutes on two own accounts, then the time played is 1 hour 15 minutes.
  - **S2** Given a remake, a game Riot broke off, or a game of a team that no own account played, then it does not count.
  - **S3** Given two own accounts in the same game, then the time counts once and everything else for both.
  - **S4** Given a number that Riot did not send for a game, then this game adds nothing to it; given no game with this number, then it is not shown.
  - **S5** Given a duration, then it is written in days, hours and minutes, the two largest of them that are not zero.

| Number | Most in one game | From Riot's answer |
|---|---|---|
| Time in the game | yes, the longest | duration of the game |
| Time spent dead | yes | `totalTimeSpentDead` |
| Deaths | yes | `deaths` |
| Kills, assists | yes, kills | `kills`, `assists` |
| Double, triple, quadra and pentakills | no | `doubleKills` to `pentaKills` |
| Turrets destroyed | yes | `turretKills` |
| Gold earned | yes | `goldEarned` |
| Minions and monsters killed | yes | `totalMinionsKilled`, `neutralMinionsKilled` |
| Damage to champions | yes | `totalDamageDealtToChampions` |
| Wards placed, control wards bought | no | `wardsPlaced`, `visionWardsBoughtInGame` |
| Dragons, barons and heralds stolen | no | `objectivesStolen` |
| "Enemy missing" pings | yes | `enemyMissingPings` |
| Games given up | no | lost games with `gameEndedInSurrender` |

### REAL-003 Funny texts
- **Status:** approved · **Priority:** Later · **Since:** —
- **Requirement:** THE SYSTEM SHALL write one short funny sentence beside each number of SCR-reality, chosen by the size of the number.
- **Rationale:** The boss, 2026-12-29: "It should add funny texts to it, like for deaths and things".
- **Scenarios:**
  - **S1** Given a number, then there are at least three sizes with at least two sentences each; the size decides which, and the time of the click which of them.
  - **S2** Given the same result, then the sentences stay the same until the next click.
  - **S3** Given a sentence that compares, such as "that is 14 working days", then the comparison is worked out from the number and is right.
  - **S4** Given the sentences, then they laugh about the game and with the player: nothing about the body, illness, origin or other people, and no name of a real person or company.
  - **S5** Given English or German, then every sentence is there in both, and each is written for its language instead of translated word by word.

### REAL-004 What the numbers leave out
- **Status:** approved · **Priority:** Later · **Since:** —
- **Requirement:** THE SYSTEM SHALL say on SCR-reality that only the loaded ranked games count, and that the real numbers are higher.
- **Rationale:** Riot gives no time for all years and modes, and an estimate would look like a fact (A-124).
- **Scenarios:**
  - **S1** Given a result, then this stands beside the time in the game, not only at the end of the page.

## Out of scope

- An estimate for normal games, ARAM and earlier years.
- Comparing with friends, and sharing a picture. Ideas for later.
