# CR-0058 The new Profile

- **Type:** change · **Status:** verified · **Opened:** 2026-12-31
- **Intent:** A profile says at one look who this is: ranks, record, champions, games, for all queues or one.

## Why

The boss, 2026-12-31: "Profile is kinda bloated … remove those 4 and put the ranks on the left. Then add small tabs, similar to League of Graphs, with the ranked queues for easy switch … the box with all ranks and the graphic can go … We want the main overview to simply be a number with 502-450 for example, wins green and losses red. The best champions box can go too! I prefer in most played to have an option to see the highest mastery points … Profile changes of course apply also for team or enemy players." Preview: `design/mockups/profile.html`.

Later the same day, after the preview: several ticked accounts get a slimmer page of their own, "Combined accounts" (STAT-037), because it was not clear that their numbers are added up.

## Regression guards

- STAT-001, STAT-002, STAT-032: which games count, and the choice of seasons, SHALL CONTINUE TO work as before.
- STAT-003, STAT-004 on SCR-champion: the key numbers of a champion SHALL CONTINUE TO be there.
- STAT-005: the list of games SHALL CONTINUE TO have the same numbers in each row.
- SCOUT-037: a profile of a player SHALL CONTINUE TO keep its own ticks and filters in its tab.

## Impact

`src/ui/pages/Overview.tsx` (built anew; `Profile.tsx` uses the same component), `src/ui/PlayedBox.tsx` and `src/ui/BestChampions.tsx` (deleted, with what only they need in `src/core`, `src/data` and `src/main`), `src/ui/style.css`, both languages.

## Other spec updates

- `design/direction.md`, rule 3: a profile has its queues as tabs, because they filter this one page.
- `design/screens.md`: SCR-overview, SCR-profile.

## History

- 2026-12-31 opened and approved: asked for by the boss in the feedback after trying the app
- 2026-12-31 STAT-037 added, STAT-028 and STAT-035 changed: asked for by the boss after the preview
- 2026-12-31 STAT-038 added: drawn as an idea in `design/mockups/profile.html`, and the boss said yes
- 2027-01-01 verified
