# From the leagues (`IMP`)

How do our matches and the next enemy team get into the app without typing?

- **Journeys:** J-09 · **Screens:** SCR-teams, SCR-matches, SCR-match, SCR-facts · **NFRs:** NFR-PRIV-001, NFR-SEC-001, NFR-OFFL-001, NFR-INTL-001 · **Decisions:** ADR-0016 · **Depends on:** SCOUT, MATCH, TEAM

Two leagues, two ways. The **Alpine League** is read by the app itself. From the **Prime League** a person copies the page of a team or of a match and pastes it. Built after the other features (boss, 2027-01-02). What the pages hold is in `../../notes/2027-01-01-league-import.md`.

**Line-up:** the five who play in one match. **Members:** everybody who is registered for the team.

## Requirements

### IMP-001 A team from a pasted page
- **Status:** approved · **Priority:** later · **Since:** —
- **Requirement:** WHEN the player pastes the page of a team of the Prime League, THE SYSTEM SHALL fill the form of a team with its name and all members with their Riot IDs.
- **Rationale:** The boss, 2027-01-02: "that html gives the team names already, that is most we need", "copying the html once per team is fine".
- **Scenarios:**
  - **S1** Given a page with seven members, then the form shows the name and seven players with their Riot IDs; it is stored with "Save", and everything can be changed before.
  - **S2** Given this team is in the app already, then its form opens with the new members added and marked. Those who are not on the page any more stay, with a remark and a button to remove them.
  - **S3** Given a member without a Riot ID on the page, then the form names them as left out.
  - **S4** Given our own team, then the same happens there, and the accounts of "me" stay those of the sidebar.
  - **S5** Given more members than a team can have (A-81), then the first ones are taken and the others are named.
  - **S6** Given Riot IDs with spaces or umlauts, then they are taken as they stand on the page.
  - **S7** Given a new member who is a second account of somebody in the team, or a name that changed, then the player has two entries until somebody puts them together; nobody is joined by guessing.
  - **S8** Given the form of one team and the page of another, known by its number, or, as long as the form has no number, by a name and players that have nothing in common, then the form stays as it is and says whose page it is.
- **Depends on:** SCOUT-001, IMP-006

### IMP-002 A match from a pasted page
- **Status:** approved · **Priority:** later · **Since:** —
- **Requirement:** WHEN the player pastes the page of a match of the Prime League on SCR-matches, THE SYSTEM SHALL fill the form of a match with date, time, league and enemy team.
- **Rationale:** The boss, 2027-01-02: "To create a new match, I would want to copy in the html of following page".
- **Scenarios:**
  - **S1** Given a page of a match on 16 January at 20:00, then the form shows this day and time in the time of this PC, "Prime League" and "Best of 3"; the match is created with one click.
  - **S2** Given the enemy team is not in the app and its line-up is on the page, then it is created with these five.
  - **S3** Given neither the team in the app nor a line-up on the page, then the form keeps what it has and asks for the page of the team.
  - **S4** Given the page of a match that is in the app already, then that one opens with what is new, and no second one is created.
  - **S5** Given nothing says which of both teams is ours, neither number, accounts nor name, then the form asks once, and remembers it.
  - **S6** Given a match that has been played, then its results and picks come from Riot as always (MATCH-009).
  - **S7** Given the form waits for the page of the team (S3), when that page is pasted into the same field, then the enemy is created with all its members together with the match.
  - **S8** Given a match without a page, entered by hand, against the same team in the same league and at most 14 days away from the date on the page, then it is that match; one that was played on another day is not.
- **Depends on:** MATCH-001, IMP-001, IMP-004

### IMP-003 The time of a match
- **Status:** approved · **Priority:** later · **Since:** —
- **Requirement:** WHERE the time of a match is known, THE SYSTEM SHALL show it with the date on SCR-matches and SCR-match.
- **Rationale:** Both leagues name it, and until now a match has only a date.
- **Scenarios:**
  - **S1** Given a match from a page, then its time stands beside the date.
  - **S2** Given a match entered by hand, then a time can be entered and may stay empty.
  - **S3** Given a PC in another time zone, then it shows the same moment in its own time.
  - **S4** Given another date is entered for a match with a time, then the time of day stays.

### IMP-004 The line-up from the page
- **Status:** approved · **Priority:** later · **Since:** —
- **Requirement:** WHEN a pasted match page names a line-up, THE SYSTEM SHALL take its five players as the ones who play in this match.
- **Rationale:** The boss, 2027-01-02: "This one shows also what players are in the lineup. So add all members to a team, then in comparison 5 have to be selected, either manually OR by copying in the html".
- **Scenarios:**
  - **S1** Given an enemy team with seven members and a line-up of five, then Face-off, bans and draft of this match calculate with these five, and the other two can still be chosen. A choice made on Face-off stays there until "Keep for the match" is pressed.
  - **S2** Given somebody in the line-up who is not in the team, then they are added to it. Rosters change between two pastes.
  - **S3** Given only one of the two line-ups was handed in, then only this one is taken, and the page says that the other one is missing.
  - **S4** Given the five, then their roles are those chosen in the team, and otherwise come from their games (SCOUT-011), among these five only.
  - **S5** Given a line-up chosen by hand and another one on the page, then both are shown, and the one by hand stays until "Take over" is pressed.
  - **S6** Given a match in the app whose line-ups were handed in later, when its page is pasted on SCR-match, then the line-ups are taken there. The page of another match changes nothing, and the field says so.
- **Depends on:** SCOUT-011, SCOUT-020

### IMP-005 Choose the five by hand
- **Status:** approved · **Priority:** later · **Since:** —
- **Requirement:** WHERE a team has more than five players, THE SYSTEM SHALL let the player choose on SCR-facts and SCR-match which five of them play.
- **Rationale:** As above: "either manually OR by copying". Today only a single role can be given to a substitute (SCOUT-020).
- **Scenarios:**
  - **S1** Given seven players, then a list shows all seven with role and rank, five of them ticked. A sixth tick is only possible once another one is taken away.
  - **S2** Given a choice in a match, then it is kept with this match and is the same for all of us (TEAM-007).
  - **S3** Given two of the five with the same role, then the page names the role that is open, and it can be given to one of them there.
  - **S4** Given a team of five, then there is nothing to choose, and no list is shown.
  - **S5** Given fewer than five ticked, then those who are ticked play, and the first line-up fills the other roles, as until now (SCOUT-020).
- **Depends on:** SCOUT-020

### IMP-006 Only what is needed from a pasted page
- **Status:** approved · **Priority:** later · **Since:** —
- **Requirement:** THE SYSTEM SHALL take from a pasted page only the names of the teams, the names and Riot IDs of their players, date, time, best of how many, and the league's numbers of team and match, and discard the rest at once.
- **Rationale:** The page of somebody who is signed in also holds their own name and accounts, a security token and their tickets.
- **Scenarios:**
  - **S1** Given a page with such a token, then it is in no file of the app, in no log, in no saved file, in no text for an AI and not in the shared database.
  - **S2** Given the boxes "My account" and "My teams" on the page, then nobody of them is taken as a member.
  - **S3** Given scripts and pictures in the page, then no script runs and nothing is loaded.
  - **S4** Given the text was read, then the field is empty again.
  - **S5** Given a copied page, then it is taken apart in the window of the app, and only the listed parts go any further.

### IMP-007 Not the right text
- **Status:** approved · **Priority:** later · **Since:** —
- **Requirement:** IF the pasted text is not the page of a team or a match of the Prime League, THEN THE SYSTEM SHALL say what it is missing and change nothing.
- **Rationale:** One wrong key, and the clipboard holds something else.
- **Scenarios:**
  - **S1** Given any other text, then the field says how to copy the page, in two steps.
  - **S2** Given a page of the right site without players, because the league changed it, then what was found is offered, and the field says what is missing and that an OP.GG link works as well (SCOUT-002).
  - **S3** Given the page in German or in English, then both are read.
  - **S4** Given another whole page of the league, such as a profile, then nothing of it is taken, not even the Riot IDs that stand on it: they can be those of whoever copied it.

### IMP-008 Our matches in the Alpine League
- **Status:** approved · **Priority:** later · **Since:** —
- **Requirement:** WHEN the page of our team at the Alpine League names a match that is not in the app, THE SYSTEM SHALL create it with date, time, league and enemy team.
- **Rationale:** The boss, 2027-01-01: "we would get info in our app about matches, and the teams are automatically created".
- **Scenarios:**
  - **S1** Given the link of our team, entered once on SCR-teams, then the next match stands on SCR-matches, marked as new and as coming from the Alpine League.
  - **S2** Given the enemy team is not in the app, then it is created with all Riot IDs of the page of the match, and its games load as for every team with a match.
  - **S3** Given a team with at least three of the same accounts, then it is that team; missing players are added, and nobody is removed.
  - **S4** Given a text that is no link of a team of the Alpine League, then the field says so and nothing is asked.
  - **S5** Given a match from there that somebody deleted, then it does not come back.
  - **S6** Given no Riot key, then the match and the team are created all the same.
  - **S7** Given a match without an opponent yet, then it is created as soon as the page names one.
  - **S8** Given a match entered by hand against the same team in the same league, at most 14 days away, then it is that match, and no second one is created; one that was played on another day is not.
  - **S9** Given two apps that find the same match at the same time, then there is one match, not two.
  - **S10** Given the match was opened once on this PC, then its mark "New" is gone.
- **Depends on:** MATCH-001, SCOUT-001, SCOUT-002

### IMP-009 When it looks
- **Status:** approved · **Priority:** later · **Since:** —
- **Requirement:** WHILE a link of our team is stored, THE SYSTEM SHALL look at the page of our team and at those of its coming matches once a day, and when the player presses "Update".
- **Rationale:** ADR-0016. A league moves a match a few times in a season, not every hour.
- **Scenarios:**
  - **S1** Given one of us looked today, then the apps of the others take that result and ask nothing (TEAM-007).
  - **S2** Given several pages, then they are asked one after the other with two seconds between them.
  - **S3** Given the league refuses, or its `robots.txt` shuts these pages for programs, then it is not asked for a day by any of our apps, also not with "Update" or another link, and the page says so. A `robots.txt` that has moved elsewhere counts as shut.
  - **S4** Given no connection or an unknown form of the page, then everything stays as it was, the page says since when, and matches can be entered by hand.
  - **S5** Given the link is removed, then nothing is asked any more, and the matches stay.
  - **S6** Given the last look is less than ten minutes old, when "Update" is pressed, then the league is not asked again.
  - **S7** Given somebody else writes a match right now (TEAM-008), then the look changes nothing in it, and the next one does.
  - **S8** Given the site does not answer, then it is asked once more an hour later, and after that once a day until it does. Given it does not know our team, then a day later, and with another link at once.

### IMP-010 What was typed stays
- **Status:** approved · **Priority:** later · **Since:** —
- **Requirement:** IF a page says something else than what a person entered, THEN THE SYSTEM SHALL show both and change nothing until "Take over" is pressed.
- **Rationale:** As for the results from Riot (MATCH-010): an entry that changes by itself costs the trust in all others.
- **Scenarios:**
  - **S1** Given a date that came from the page and is another one there now, then it changes by itself, and the match says "Moved from 16 to 18 January".
  - **S2** Given a date entered by hand, then the match says what the league has, with "Take over" and "Keep". The same when the date was entered in an app of an older version, which knows no time: then the time of day stays.
  - **S3** Given "Keep", then it is not asked again until the page says something new.
  - **S4** Given a draft, notes or results of this match, then they stay in every case.
  - **S5** Given a match entered by hand without a time on the same day, then the time of the page is taken: nobody entered another one.

## Out of scope

- Signing in at a league, and handing in a line-up there.
- Tables and results of other teams.
- **Bans and picks from the match page of the Prime League.** They stand there in their real order, which Riot does not tell (MATCH, out of scope), and with the sides. That would also show what an enemy banned and picked in earlier matches. Worth a requirement of its own once the rest works.
