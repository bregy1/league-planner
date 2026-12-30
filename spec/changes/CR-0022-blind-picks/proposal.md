# CR-0022 Blind picks

- **Type:** change · **Status:** approved · **Opened:** 2026-12-30
- **Intent:** The app says for every champion how likely it is to be countered when it is picked before the opponent.

## Why

The boss, 2026-12-29: "only safe as first pick is bad phrasing, this should show champions which can be blind picked"; 2026-12-30, on the four proposed points: "okay 1-4". Research and method: `notes/2026-12-29-blind-picks.md`.

## Affected

- **IDs:** ADDED DRAFT-018 · MODIFIED SCOUT-029
- **Screens:** SCR-facts (part "Champions"), SCR-match

## Regression guards

- DRAFT-012, DRAFT-013, DRAFT-014: the advice SHALL CONTINUE TO name the same champions with the same numbers. A blind pick gives no points (ADR-0010, point 5).
- SCOUT-029.S1, S2: value and order of the champions SHALL CONTINUE TO be the same.
- NFR-PERF-001 SHALL CONTINUE TO hold.

## Risks

- The numbers are from solo queue. In a league, teams prepare for each other. The page says so.
- Only the opponent of the role is looked at. For a jungler this is the smaller part of what matters, but the numbers against the other roles are loaded for a part of the champions only (A-140).
- SCOUT-029 is written against the text of CR-0019, which is verified and not closed yet. CR-0019 has to be closed first.
- Only the method comes from the videos. No number and no list of the author is used, because the terms forbid it, for private use as well.

## Other spec updates

- `product/glossary.md`: blind pick, counter pick. `design/screens.md`: SCR-facts, SCR-match. `product/assumptions.md`: from A-138. Written while building.

## History

- 2026-12-30 opened; the four points were approved by the boss
