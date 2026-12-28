# CR-0015 Matches with a draft tool, Overview with ten players

- **Type:** baseline, with changes · **Status:** closed · **Opened:** 2026-12-28
- **Intent:** The player keeps the matches of the team, drafts along with live advice, and sees all ten players at a glance before.

## Why

The boss, 2026-12-28: "draft is what it means, it looks like the league draft"; "we rename draft and call it matches"; "I liked the 10 player listing with all champs". Mockup `design/mockups/matches.html`, accepted the same day with two notes: one-trick as a label, won and lost in green and red over the whole row.

## Affected

- **IDs:** IN SCOPE MATCH-001 to MATCH-008, DRAFT-009 to DRAFT-017 · MODIFIED SCOUT-001, 004, 006, 008, 009, 012, 018, 020, DRAFT-001, 004, 006, 008 · ADDED SCOUT-023 · REMOVED SCOUT-019
- **Screens:** SCR-matches, SCR-match, SCR-player (new), SCR-facts, SCR-teams; SCR-comparison goes
- **Decisions:** ADR-0009

## Data the boss has already

- Every enemy team with a match day becomes a match with this day and league, with a draft and fearless, so nothing typed in is lost. The own team and all loaded games stay.

## Regression guards

- SCOUT-010: teams and matches SHALL CONTINUE TO change nothing in the own numbers.
- SCOUT-022: "Load all" SHALL CONTINUE TO load the whole season of a team.
- CNTR-005: the lane matchups of the counter pick SHALL CONTINUE TO show the same numbers, although matchups against other roles are stored now.
- DRAFT-008: the facts SHALL CONTINUE TO hold under the limits of its table.

## Other spec updates

- `design/screens.md`: SCR-comparison goes, SCR-player comes, SCR-facts and SCR-teams follow the delta. `design/tokens.md`: `won` and `lost`. `design/direction.md`, rule 6: results of matches are green and red.
- Every "SCR-comparison" in requirements that are not in the delta becomes SCR-match.

## History

- 2026-12-28 opened and approved: mockup accepted by the boss with notes
- 2026-12-28 while building: DRAFT-014.S3 added, because a ban could be suggested for a champion that is also our advice; A-105, A-106
- 2026-12-28 after an independent review: DRAFT-010.S3 and DRAFT-013 say exactly what ADR-0009 decides ("role?" for each champion, the best known one is advised or none), DRAFT-013.S4 added, DRAFT-008.S3 and SCOUT-023.S3 more precise; DRAFT-001.S6, DRAFT-010.S4, MATCH-005.S4 and MATCH-008 added; A-104, A-108, A-109, A-110, A-111
- 2026-12-28 verified: built, reviewed independently, their points repaired
- 2026-12-29 closed (spec v9.0)
