# CR-0071 Refresh what is looked at

- **Type:** change · **Status:** verified · **Opened:** 2027-01-01
- **Intent:** The own accounts and the own team are refreshed by themselves every two hours, every other account when somebody opens it, and for a few days longer when it is looked at often.

## Why

The boss, 2027-01-01, asked how old data may be on a match day: "basically only refetch accounts which also got opened! op.gg style. So own, me accounts get refetch automatically! … We could auto refresh frequently looked accounts. So if i look into an account for some days in a row, they may be refetched for some more days without looking at them. On a daily basis for them is enough. Team and own accounts are fetched always, with those 2 hour limit!, not 1 hour."

Until now the own accounts were refreshed at the start and by "Update" only, and every team once a day, looked at or not. Sharing (TEAM-005) builds on the same rule.

## Regression guards

- SCOUT-006: a new team SHALL CONTINUE TO be loaded by itself, also when nobody opens it.
- ACC-010, SCOUT-006.S6: a load that was cut off SHALL CONTINUE TO go on after the next start, whatever the two hours say.
- SCOUT-022: the whole season of a team SHALL CONTINUE TO be loaded once it was asked for.
- ACC-011: Riot's limits SHALL CONTINUE TO be kept, and own accounts come first.
- MATCH: the games of a match day SHALL CONTINUE TO be looked for every ten minutes (A-114).

## Impact

`src/main/sync.ts`, `src/main/teamLoad.ts`, `src/main/service.ts`, `src/main/main.ts` (the hourly look), `src/data/schema.ts` with migration 0025 (on which days an account was opened), the pages that open an account, and their tests.

## Other spec updates

- `product/assumptions.md`: A-342 to A-345.
- `product/team.md`: TEAM-005 uses the same rule (already changed with this request).

## History

- 2027-01-01 opened and approved: the rule is the one of the boss
- 2027-01-01 verified
