# CR-0066 Keep the kills of a match

- **Type:** change · **Status:** verified · **Opened:** 2026-12-31
- **Intent:** The app keeps who killed whom, where and when, from every course of a match it loads anyway.

## Why

The boss, 2026-12-31: "you get ganked a lot", "you get solokilled a lot" as things a player should see. The kills are in Riot's answer that the app asks for already (ACC-014), but were thrown away. Riot keeps the course for one year, so every match loaded without them is lost for this later.

## Regression guards

- ACC-014, STAT-009: gold at 15 minutes and the course SHALL CONTINUE TO be read as before, also from matches stored without kills.
- ACC-012: no match SHALL be asked for again because of this.

## Impact

`src/core/match.ts` (the course), `src/sources/riot.ts` (what is read of the answer). No migration: the course is stored as one compressed text.

## Other spec updates

- None.

## History

- 2026-12-31 opened and approved: part of the feedback of the boss; nothing is asked from Riot in addition
- 2027-01-01 verified
