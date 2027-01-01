# Delta of CR-0076

## MODIFIED

### STAT-030 Peak and past ranks
- **Status:** approved · **Priority:** MVP · **Since:** CR-0044
- **Requirement:** THE SYSTEM SHALL show on a profile the rank at the end of earlier seasons, of several chosen accounts the highest one, and for a single account also its highest rank of this season.
- **Rationale:** The boss, 2026-12-31: "'highest rank this season' and also ranks of preseason, like League of Graphs".
- **Scenarios:**
  - **S1** Given several chosen accounts, then no peak of this season is shown (STAT-037), and the past seasons are those of S11.
  - **S2** Given a profile is opened, of whomever, then OP.GG is asked for the past ranks of each chosen account, one after the other, at most once in 30 days (S9, S10), with nothing but the Riot ID and the region. Then one line for each year follows, the newest first, with the last rank of the year and its peak where it is known; of a year with several splits the last one counts.
  - **S3** Given the source does not answer, then the ranks fetched before stay with their age, and the page offers to try again.
  - **S4** Given no source was asked yet, then the peak is the highest rank the app has seen itself, with the day since when; also when OP.GG knows earlier seasons but nothing of this one.
  - **S5** Given a season without a rank, then it is not in the list.
  - **S6** Given OP.GG and the app itself know the same season, then the higher peak counts, and the end the app has seen itself (STAT-033). OP.GG knows solo only: in the tab "Flex" and "Ranked 5s" the past seasons say "Solo".
  - **S7** Given an answer in an unknown form, then no rank is taken from it, and the page says that past seasons are not available.
  - **S8** Given OP.GG refuses requests, then it is left alone for a day for every account (CNTR-002.S3), and the page says so in place of "Try again".
  - **S9** Given an answer from before 15 January, when the profile is opened from that day on, then it is asked for once more, because only then the season before has its end (STAT-033.S3).
  - **S10** Given Riot has a new name for the account, then it is asked for again with the new name when the profile is opened; until then the ranks fetched before stay.
  - **S11** Given several chosen accounts, on the page "Combined accounts" and in the view "All accounts", then the box "Past seasons" says "Highest of 3 accounts" and has one line for each year with the highest final rank and the name of its account; the peak is the highest of all of them, and when it belongs to another account, that one is named too. An account without a rank in a year is not counted there.
  - **S12** Given several chosen accounts and OP.GG did not answer for some of them, then the box says for which, the others stay, and "Try again" asks for these only.
  - **S13** Given several chosen accounts and the new season has begun for one of them only, then the season before counts for all of them.
- **Depends on:** STAT-024, STAT-033, CNTR-012

### STAT-037 Several accounts together
- **Status:** approved · **Priority:** MVP · **Since:** CR-0058
- **Requirement:** WHILE several accounts are chosen on a profile, THE SYSTEM SHALL show the page as "Combined accounts" (`profile.combined`), with only what is true of all of them together, and say in every box that its data is combined.
- **Rationale:** The boss, 2026-12-31: "it is not ultimately clear that ALL ticked accounts come together. So we show this new design page if only 1 account is selected. For multiple accounts … basically the same page, just a little less, the specific account info we don't need." And: "use almost the same but give the info everywhere … User has to know this is combined data, that is the important part."
- **Scenarios:**
  - **S1** Given three of four accounts are ticked, then the page is headed "Combined accounts", says "3 of 4 accounts" and names the three; there is no level, no picture of an account and no peak of this season; the past seasons are the highest ones (STAT-030.S11).
  - **S2** Given the ranks, then the highest current one of each queue stands there, one line each, with the name of its account; a queue without a rank is left out.
  - **S3** Given record, roles, champions and mastery, then they are the sums of the ticked accounts.
  - **S4** Given the last games, then each names its account, at every width of the window.
  - **S5** Given the name of an account on this page is clicked, then only this account is ticked, and the page shows it as STAT-035 says; "All" in the sidebar leads back.
  - **S6** Given a player of a team, then the name of the player stays the heading, and "Combined accounts" stands below it.
  - **S7** Given a profile with a single account, or one tick left, then nothing on the page says "combined", and the last games name no account.
  - **S8** Given record, roles, champions and last games, then the head of each box carries the same mark, "Combined, 3 accounts" (`profile.combined.mark`), and pointing at it or reaching it by keyboard names the accounts. The boxes with the ranks and the past seasons say "Highest of 3 accounts" instead, because ranks cannot be added up.
- **Depends on:** STAT-011, STAT-024, STAT-036, ACC-015
