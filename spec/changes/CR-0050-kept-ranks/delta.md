# Delta of CR-0050

## ADDED

### STAT-033 Ranks outlive the season
- **Status:** approved · **Priority:** MVP · **Since:** CR-0050
- **Requirement:** THE SYSTEM SHALL keep for every account, rank queue and season the highest and the last rank it has seen, and use the last one while the account has none in the current season.
- **Rationale:** Riot tells the rank of today only, and the season ends on 6 January 2027. The boss: "'highest rank this season' and also ranks of preseason … fill it in smartly".
- **Scenarios:**
  - **S1** Given Diamond II is seen on one day and Diamond III later, then the peak of the season is Diamond II with its day, and the last one is Diamond III.
  - **S2** Given ranks are fetched again and the number of games of this rank has fallen, then a new season has begun for it: the season before keeps its peak and its end.
  - **S3** Given the first patch of the new season is out, but the number of games has not fallen, then until 14 January the rank still belongs to the season before.
  - **S4** Given the profile, then it shows the peak of this season and below it the seasons before with peak and end, the newest first, for the best of the chosen accounts with its name, and since which day the app has been watching.
  - **S5** Given an account without a rank in the current season and a rank at the end of the one before, then the highest rank, the main account and the smurf label follow the old one, and it is shown with its year.
  - **S6** Given an account that never had a rank while the app was watching, then nothing is made up, and no empty season is listed.
  - **S7** Given the ranks stored before this version, then they are taken over as seen on the day they were fetched, and those of team accounts are asked for once more with the next update, because only then the app knows their number of games.

## MODIFIED

None.

## REMOVED

None.
