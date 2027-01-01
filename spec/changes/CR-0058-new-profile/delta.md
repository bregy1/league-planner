# Delta of CR-0058

## ADDED

### STAT-035 Who this is, on the left
- **Status:** approved · **Priority:** MVP · **Since:** CR-0058
- **Requirement:** WHILE one account is chosen on a profile, THE SYSTEM SHALL show at the left its ranks, the record as won and lost games, the peak, the past seasons, and the roles.
- **Rationale:** The boss, 2026-12-31: "put the ranks on the left … simply a number with 502-450, wins green and losses red … I like to see past seasons there then".
- **Scenarios:**
  - **S1** Given 952 counted games with 502 won, then "502 – 450" is the largest number of the page, 502 green and 450 red, each with its word, and the win rate stands beside it, smaller.
  - **S2** Given ranks in several queues, then the best one is large with its crest and points, and the others stand below it, one line each.
  - **S3** Given a queue tab, then the rank, the record, the peak and the roles are those of this queue; for "Tournament", which has no rank, the best rank of any queue stays, with the name of its queue.
  - **S4** Given the roles, then each played role has its games and its win rate, the most played first.
  - **S5** Given an account that has no rank and no past season, then the box says "no rank yet", and nothing is made up.
- **Depends on:** STAT-002, STAT-024, STAT-033, STAT-037

### STAT-036 Queues as tabs
- **Status:** approved · **Priority:** MVP · **Since:** CR-0058
- **Requirement:** THE SYSTEM SHALL offer on every profile the tabs All, Solo, Flex, Ranked 5s and Tournament, each with its number of games, and apply the chosen one to everything on the page.
- **Rationale:** The boss, 2026-12-31: "small tabs, similar to League of Graphs … I like to have the tournament queue, really good. All is also good!"
- **Scenarios:**
  - **S1** Given 668 solo and 229 flex games, when "Solo" is chosen, then ranks, record, champions, roles and games are those of the 668.
  - **S2** Given no game of Ranked 5s or with a tournament code, then this tab is not there; All, Solo and Flex always are.
  - **S3** Given the keyboard, then the arrow keys go from tab to tab.
  - **S4** Given a tab is chosen on the own profile, then SCR-statistics and SCR-champion follow it (STAT-007.S4); the profile of another player keeps its own.
- **Depends on:** STAT-007

### STAT-037 Several accounts together
- **Status:** approved · **Priority:** MVP · **Since:** CR-0058
- **Requirement:** WHILE several accounts are chosen on a profile, THE SYSTEM SHALL show the page as "Combined accounts" (`profile.combined`), with only what is true of all of them together, and say in every box that its data is combined.
- **Rationale:** The boss, 2026-12-31: "it is not ultimately clear that ALL ticked accounts come together. So we show this new design page if only 1 account is selected. For multiple accounts … basically the same page, just a little less, the specific account info we don't need." And: "use almost the same but give the info everywhere … User has to know this is combined data, that is the important part."
- **Scenarios:**
  - **S1** Given three of four accounts are ticked, then the page is headed "Combined accounts", says "3 of 4 accounts" and names the three; there is no level, no picture of an account, no peak and no past season.
  - **S2** Given the ranks, then the highest current one of each queue stands there, one line each, with the name of its account; a queue without a rank is left out.
  - **S3** Given record, roles, champions and mastery, then they are the sums of the ticked accounts.
  - **S4** Given the last games, then each names its account, at every width of the window.
  - **S5** Given the name of an account on this page is clicked, then only this account is ticked, and the page shows it as STAT-035 says; "All" in the sidebar leads back.
  - **S6** Given a player of a team, then the name of the player stays the heading, and "Combined accounts" stands below it.
  - **S7** Given a profile with a single account, or one tick left, then nothing on the page says "combined", and the last games name no account.
  - **S8** Given record, roles, champions and last games, then the head of each box carries the same mark, "Combined, 3 accounts" (`profile.combined.mark`), and pointing at it or reaching it by keyboard names the accounts. The box with the ranks says "Highest of 3 accounts" instead, because ranks cannot be added up.
- **Depends on:** STAT-011, STAT-024, STAT-036, ACC-015

### STAT-038 All accounts side by side
- **Status:** approved · **Priority:** MVP · **Since:** CR-0058
- **Requirement:** WHEN "All accounts" (`profile.accounts`) is chosen on a profile with more than one account, THE SYSTEM SHALL show one row for each account, one row for the ticked ones together, and the champions played most by account.
- **Rationale:** The boss, 2026-12-31: "an account overview page within the profile is an idea, so where all accounts similar to reality check get combined", and yes to the preview the same day.
- **Scenarios:**
  - **S1** Given a profile with four accounts, then "Profile | All accounts" stands at the top right; with one account the switch is not there.
  - **S2** Given the table, then each row has the account, "main" or "smurf account" as elsewhere, level, rank in Solo and Flex, peak in Solo, games with their share, record, win rate, KDA, main role, the three champions played most, the time in game and the day of the last game; every column with a value to compare sorts.
  - **S3** Given an account that is not ticked, then its row stands below the others, dimmed, with "not ticked", and the row "Combined, 3 accounts" does not count it.
  - **S4** Given the row "Combined, 3 accounts", then games, record, win rate, KDA, role, champions and time are sums of the ticked accounts, the ranks are the highest ones, and level, peak and last game stay empty.
  - **S5** Given "Champions by account", then the ten champions played most have a combined column first and one column for each ticked account, each with win rate and games; "–" means never played there.
  - **S6** Given a queue tab or a season, then both tables count only its games.
  - **S7** Given the name of an account is clicked, then only this account is ticked, and "Profile" shows it (STAT-035).
  - **S8** Given a player of a team, then the same view stands on their profile, with their accounts and their own ticks.
  - **S9** Given a narrow window, then columns drop out, the least important first, and nothing is cut off; the name, the rank in Solo, games, record and win rate always stay.
- **Depends on:** STAT-030, STAT-036, STAT-037, REAL-002

## MODIFIED

### STAT-028 Level
- **Status:** approved · **Priority:** MVP · **Since:** CR-0041
- **Requirement:** WHILE one account is chosen on a profile, THE SYSTEM SHALL show its level beside the name, and always the level of each account in its box.
- **Rationale:** The boss, 2026-12-31: "for any player profile, player level is missing!"; later the same day: "the specific account info we don't need" for several accounts.
- **Scenarios:**
  - **S1** Given several chosen accounts, then no level stands at the name; each account box keeps its own.
  - **S2** Given an account without a stored game, then its level is "–".

### STAT-003 Key numbers
- **Status:** approved · **Priority:** MVP · **Since:** CR-0002
- **Requirement:** THE SYSTEM SHALL show on SCR-champion record, win rate, KDA, CS per minute, gold difference at 15 minutes and vision per minute.
- **Rationale:** Feature map and mockup. The boss, 2026-12-31: not on a profile any more.
- **Scenarios:**
  - **S1** Given two games with 6/1/7 and 0/5/3, then KDA is 2.67 ((6+0+7+3) ÷ (1+5)), calculated from the sums and not as an average of the two games.
  - **S2** Given games without any death, then KDA is calculated as if there had been one.
  - **S3** Given one game with 200 CS in 25 minutes and one with 100 CS in 20 minutes, then CS per minute is 6.7 (300 ÷ 45).
  - **S4** Given any of these numbers, when the player points at it or reaches it by keyboard, then its meaning is explained.
- **Depends on:** STAT-009

### STAT-011 Most played champions, or the highest mastery
- **Status:** approved · **Priority:** MVP · **Since:** CR-0003
- **Requirement:** THE SYSTEM SHALL list on every profile the eight most played champions of the chosen queue, or those with the highest mastery, and all of them when the player asks for them, with games, win rate, KDA, gold difference at 15 minutes and mastery points.
- **Rationale:** J-01 and mockup. Boss, 2026-12-28: "I like to be able to expand it, so to see all in the end"; 2026-12-31: "I prefer in most played to have an option to see the highest mastery points … the most played or highest mastery is already filtered by that, I can see what they play soloq and what they play flex".
- **Scenarios:**
  - **S1** Given games on nine champions, then the eight with the most games are listed, the most played first.
  - **S2** Given the page Statistics is switched on (SET-021) and this is the own profile, when "Open statistics" (`stat.mostPlayed.open`) is chosen, then SCR-statistics opens, grouped by champion.
  - **S3** Given games on nine champions, when "All 9" (`stat.mostPlayed.all`) is chosen, then all nine are listed in the same order, and "Fewer" (`stat.mostPlayed.fewer`) leads back to eight.
  - **S4** Given games on eight champions or fewer, then all are listed and there is nothing to expand.
  - **S5** Given 300,000 points on account A and 12,400 on account B, both ticked, then the champion shows "312k", whatever the filters of the page are; without account B it shows "300k", and a champion without points "–". A hint says that mastery counts all modes.
  - **S6** Given "Highest mastery" is chosen, then the champion with the most points is first; in the tab "All" also one without a counted game is there, with "–" for its numbers, and in a queue tab only champions played in this queue are listed.
  - **S7** Given the choice, then it stays while the app is open, for every profile.

### STAT-024 Highest rank
- **Status:** approved · **Priority:** MVP · **Since:** CR-0016
- **Requirement:** THE SYSTEM SHALL show on every profile the highest rank of the chosen accounts in the chosen queue.
- **Rationale:** The boss, 2026-12-28: "I like the highest rank to be displayed, it just looks good"; 2026-12-29: "Solo chosen: show the solo rank. Flex chosen: the flex rank. None chosen: the highest."
- **Scenarios:**
  - **S1** Given accounts in Gold II and Emerald IV, both chosen, then "Emerald IV" stands there with its points, the name of the account and a crest in the colour of the tier.
  - **S2** Given two accounts in the same tier and division, then the one with more points counts; from Master on only the points count within a tier.
  - **S3** Given no chosen account with a rank in the chosen queue, then "no rank in this queue" stands there.
  - **S4** Given "All", then the highest rank of any queue is shown, with the name of its queue.
  - **S5** Given "Flex", then only flex ranks count, also when a solo rank is higher.
  - **S6** Given "Tournament", which has no rank, then the highest rank of any queue is shown.

### SCOUT-037 Profile of a player
- **Status:** approved · **Priority:** MVP · **Since:** CR-0030
- **Requirement:** WHEN the player opens a player on SCR-teams, THE SYSTEM SHALL show SCR-profile: ranks, record, past seasons, champions, roles and last games of this player, in the form and by the rules of SCR-overview.
- **Rationale:** The boss, 2026-12-31: "If it is one account, it is just a 'virtual' profile, right, and data is displayed the same"; "we want to use the same component, right".
- **Scenarios:**
  - **S1** Given a player with several accounts, then the accounts stand in the sidebar with rank and tick, all ticked at first, and every number of the page follows the ticked ones; "All" ticks them again.
  - **S2** Given a player with one account, then it stands there in the same way.
  - **S3** Given a champion of the profile, when it is clicked, then SCR-champion opens with the numbers of this player and their ticked accounts, and "Back" leads to the profile as it was left.
  - **S4** Given a profile, then nothing on it compares the player with a player or a team.
  - **S5** Given one of us that is "me", then the profile has all own accounts; ticks there do not change the ticks of the area Solo.
  - **S6** Given the period or the queue is changed on a profile, then the pages of the area Solo keep theirs.
  - **S7** Given no stored game that counts, then the page says whether games are still to come, and shows rank and accounts all the same.
  - **S8** Given "Back", then the page beside the tab, such as SCR-teams, is as it was left, and the keyboard is on the player who was opened. The head of the profile names this page. The profile stands in a tab by the rules of SCOUT-023.S2, S3 and S9, and keeps its ticks and filters there.

## REMOVED

- **STAT-027** Best champions: the boss, 2026-12-31: "The best champions box can go too!"
- **STAT-029** Games played: the boss, 2026-12-31: "the graphic is verbose and not needed".
- **STAT-004** Compare with the last 20 games: it stood in the four boxes with numbers; the boss, 2026-12-31: "Profile is kinda bloated, i dont need the boxes … Basically remove those 4".
- **STAT-020** Solo, flex and roles: the tabs of the queues (STAT-036) and the roles beside the ranks (STAT-035.S4) take its place.
- **STAT-009.S4**, only this scenario: it goes with STAT-004. **STAT-033.S4**, only this scenario: past seasons are shown as STAT-030.S1 and STAT-037 say.
