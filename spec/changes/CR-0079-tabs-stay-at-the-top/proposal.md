# CR-0079 The tabs of the area Team stay at the top

- **Type:** baseline · **Status:** verified · **Opened:** 2027-01-01
- **Intent:** Somebody who has scrolled down can change the player or the part of a page without scrolling back.

## Why

The boss, 2027-01-01: "In the team sections, the tabs, please make sure the tabs are sticky on top! So I want to always swap between player or whatever even when scrolled down!"

## Regression guards

- SCOUT-023.S2: after "Back" the page SHALL CONTINUE TO be as it was left, with its scroll position.
- SCOUT-023.S9: the row SHALL CONTINUE TO say whose tab was closed.
- STAT-035: on the profile the tabs of the queues SHALL CONTINUE TO stay at the top, now below the row of players.

## Impact

`src/ui/Parts.tsx` (new, shared by Face-off and Synergies), `src/ui/comparison/Tabs.tsx`, `comparison.css`, `analysis.css`, `profile.css`, `strengths.css`, `maths.css`, `teams.css`, `style.css`. No migration, no new text.

## Other spec updates

- `design/screens.md`: SCR-facts, SCR-synergies and the row of tabs of the area Team.

## History

- 2027-01-01 opened and approved: the wish of the boss
- 2027-01-01 verified
