# Delta of CR-0044

## ADDED

### STAT-030 Peak and past ranks
- **Status:** approved · **Priority:** MVP · **Since:** CR-0044
- **Requirement:** WHILE one account is chosen on a profile, THE SYSTEM SHALL show its highest rank of this season and its rank at the end of earlier seasons.
- **Rationale:** The boss, 2026-12-31: "'highest rank this season' and also ranks of preseason, like League of Graphs".
- **Scenarios:**
  - **S1** Given several chosen accounts, then neither peak nor past seasons are shown (STAT-037).
  - **S2** Given a profile shows one account, of whomever, then OP.GG is asked for the past ranks of this account, at most once in 30 days (S9, S10), with nothing but the Riot ID and the region. Then one line for each year follows, the newest first, with the last rank of the year and its peak where it is known; of a year with several splits the last one counts.
  - **S3** Given the source does not answer, then the ranks fetched before stay with their age, and the page offers to try again.
  - **S4** Given no source was asked yet, then the peak is the highest rank the app has seen itself, with the day since when; also when OP.GG knows earlier seasons but nothing of this one.
  - **S5** Given a season without a rank, then it is not in the list.
  - **S6** Given OP.GG and the app itself know the same season, then the higher peak counts, and the end the app has seen itself (STAT-033). OP.GG knows solo only: in the tab "Flex" and "Ranked 5s" the past seasons say "Solo".
  - **S7** Given an answer in an unknown form, then no rank is taken from it, and the page says that past seasons are not available.
  - **S8** Given OP.GG refuses requests, then it is left alone for a day for every account (CNTR-002.S3), and the page says so in place of "Try again".
  - **S9** Given an answer from before 15 January, when the profile is opened from that day on, then it is asked for once more, because only then the season before has its end (STAT-033.S3).
  - **S10** Given Riot has a new name for the account, then it is asked for again with the new name when the profile is opened; until then the ranks fetched before stay.
- **Depends on:** STAT-024, STAT-033, CNTR-012

## MODIFIED

None.

## REMOVED

None.
