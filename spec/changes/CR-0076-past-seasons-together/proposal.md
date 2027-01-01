# CR-0076 Past seasons of several accounts

- **Type:** change · **Status:** verified · **Opened:** 2027-01-01
- **Intent:** With several accounts chosen, the profile shows the highest rank of each earlier season.

## Why

The boss, 2027-01-01: "The 'last season ranks' can also be shown with 'all accounts', so basically show the highest. That might be interesting to see an overview."

## Regression guards

- STAT-030.S2: OP.GG SHALL CONTINUE TO be asked at most once in 30 days for an account, one after the other.
- STAT-030.S3, S7, S8: for a single account the box SHALL CONTINUE TO say the same as before when there is no answer.
- STAT-037.S1: the combined page SHALL CONTINUE TO show no level and no peak of this season.

## Impact

`src/core/seen.ts`, `src/core/types.ts`, `src/main/service.ts`, `src/ui/profile/PastSeasons.tsx`, `src/ui/pages/Overview.tsx`, `src/ui/profile.css`, the texts of the profile. No migration. More questions to OP.GG: one for each chosen account, once in 30 days.

## Other spec updates

- `design/screens.md`: SCR-overview with several accounts.

## History

- 2027-01-01 opened and approved: the wish of the boss
- 2027-01-01 verified
