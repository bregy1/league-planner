# CR-0016 Choose a champion first, no page "Matchups"

- **Type:** change · **Status:** closed · **Opened:** 2026-12-28
- **Intent:** The player always knows which page and which champion they are looking at, and chooses before numbers appear.

## Why

The boss, 2026-12-28: "In matchup section, the list can be empty and the user has to select a champion first"; "All the pages look super similar"; "It is a bit weird when i click on a champion its details gets a section in the sidebar … I dont really get the difference between that and the matchup section with champ selected"; "I like the highest rank to be displayed". A little later: "we dont need matchups at all. We just move counter pick into champions section"; "it is empty per default and lets select a champion".

## Affected

- **IDs:** MODIFIED STAT-015, CNTR-005, CNTR-006, CNTR-008, CNTR-009, CNTR-013 · ADDED STAT-024, SET-012 · REMOVED CNTR-007
- **Screens:** SCR-shell, SCR-champion, SCR-counter, SCR-overview; SCR-matchups goes

## Regression guards

- STAT-015.S1, S2 and S4: champions SHALL CONTINUE TO open from Overview, Statistics and the champion pool, also with the keyboard.
- CNTR-008 to CNTR-010: marks, notes and the parts of a matchup SHALL CONTINUE TO work on SCR-counter.
- POOL-001.S6: a champion opened from the pool SHALL CONTINUE TO count all games.

## Other spec updates

- `design/screens.md`: the four screens. `design/direction.md` and `design/tokens.md`: symbols and colours of the pages, colours of the tiers. `product/assumptions.md`: A-55, A-56, A-102, A-103. Written while building.

## History

- 2026-12-28 opened and approved: asked for by the boss
- 2026-12-28 while building: CNTR-005.S4 follows CNTR-006.S3; every page has its own colour, not only every group
- 2026-12-28 verified: built, reviewed independently, their points repaired
- 2026-12-29 closed (spec v10.0)
