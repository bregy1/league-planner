# CR-0030 Profiles of players, and one page for comparing

- **Type:** change · **Status:** verified · **Opened:** 2026-12-31
- **Intent:** A player of any team opens as a profile like my own, and comparing happens on one page only.

## Why

The boss, 2026-12-31: "when I just select a player in the teams section it opens his profile, similar to when I open the 'solo' tab, right, I see rank, and can toggle his accounts … In the 'teams' section it doesn't make sense to also compare to a team … The 'overview' should be renamed to comparison or team diff or something like that. Then in there only, team diffing and comparing should be happening. The icon should also represent diffing 2 things with each other. Can also come up with a straightforward, engaging or rough name!"

## What changes

1. A player on SCR-teams opens SCR-profile: rank, key numbers, most played champions, queues, roles and last games, in the form of SCR-overview, with the accounts of this player in the sidebar.
2. A champion there opens the page of the champion with the numbers of this player.
3. The page "Overview" of the area Team is called "Face-off" (German "Duell"), with a symbol of two sides against each other. SCR-player, with the ban value and our answers, opens from there and from a match.

## Affected

- **IDs:** ADDED SCOUT-037 · MODIFIED SCOUT-021, SCOUT-023, SCOUT-025, SCOUT-031, SCOUT-032
- **Screens:** SCR-profile (new), SCR-teams, SCR-facts, SCR-player, SCR-shell

## Regression guards

- STAT-001 to STAT-009, STAT-015 to STAT-024: the pages of the area Solo SHALL CONTINUE TO show the same numbers for the ticked own accounts.
- ACC-002: the ticks of the own accounts SHALL CONTINUE TO be changed only in the area Solo.
- SCOUT-023: SCR-player SHALL CONTINUE TO open from Face-off and from a match, in the place of the page or in a tab.
- SCOUT-031.S3: SCR-teams SHALL CONTINUE TO be as it was left after "Back".
- NFR-PERF-001: a profile with 5,000 stored matches SHALL open in 200 ms.

## Out of scope

- The pages Statistics, Champion pool, Counter pick and Reality check for other players.

## Other spec updates

- `design/screens.md`: SCR-profile, new name of SCR-facts, where SCR-player is reached from.
- `product/assumptions.md`: A-153 to A-155.

## History

- 2026-12-31 opened; the request of the boss is the approval. The name was left to the team ("can also come up with a name") and can be changed with one text.
- 2026-12-31 verified
