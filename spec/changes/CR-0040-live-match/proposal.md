# CR-0040 One live match

- **Type:** change · **Status:** verified · **Opened:** 2026-12-31
- **Intent:** One match at a time can be set live and is then one click away from everywhere.

## Why

The boss, 2026-12-31: "A match, only one at a time, a user should be able to set it 'live'. Then it appears as its own section on the left, under 'live match', for easy access and to continue, in case other data was looked at. … A match then has to be closed to not be seen again. The live match is only in the team section. It is basically the draft seen, with links to Face-off for those teams if wanted."

Preview: `design/mockups/live-match.html`.

## Affected

- **IDs:** ADDED MATCH-013
- **Screens:** the sidebar, SCR-matches, SCR-match, SCR-facts

## Regression guards

- MATCH-005: a match SHALL CONTINUE TO stay until it is deleted, also after it is no longer live.

## Impact

`src/data/schema.ts` or the kept settings (which match is live), `src/ui/Shell.tsx`, `src/ui/pages/Matches.tsx`, `src/ui/matches/OpenMatch.tsx`, both languages.

## Other spec updates

- `design/screens.md`: the sidebar, SCR-matches, SCR-match. `product/assumptions.md`: an entry in the sidebar and not a tab, because it is in reach from every page and takes none of the five tabs.

## History

- 2026-12-31 opened, preview sent
- 2026-12-31 approved: the boss described it and said "just keep on working, also with next steps" (2026-12-31); they look at it in the running app
- 2026-12-31 verified
