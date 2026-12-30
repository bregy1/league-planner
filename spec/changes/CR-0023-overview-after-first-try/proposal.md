# CR-0023 Overview after the first try

- **Type:** change · **Status:** verified · **Opened:** 2026-12-30
- **Intent:** The page Overview becomes calmer and clearer, after the boss has tried it for the first time.

## Why

The notes of the boss, 2026-12-29: the violet box "does actually change size … should always be same size"; "while the team is loading … make a proper loading icon, so it can clearly be seen it is loading. And write a bit clearer that this may take a while"; "is it easily possible to include OR exclude own results? A checkbox"; "The how can win, i think this one is more with an already finished draft"; "The show all champions … does still break the site, make it so it is good comparable. … too many borders and elements, it should be more subtle". 2026-12-30: "continue".

## Affected

- **IDs:** ADDED SCOUT-033, SCOUT-034 · MODIFIED SCOUT-012, SCOUT-025, SCOUT-026, SCOUT-028
- **Screens:** SCR-facts, SCR-match

## Regression guards

- DRAFT-008: the facts SHALL CONTINUE TO be the same, with and without the own results.
- SCOUT-014, SCOUT-015, SCOUT-016: ban values and answers on SCR-player SHALL CONTINUE TO use the results.
- SCOUT-012.S4, S9 to S14: the marks, their filter and the order SHALL CONTINUE TO work.
- DRAFT-012 to DRAFT-016: with the own results, which is how the app starts, the advice SHALL CONTINUE TO be the same.
- NFR-PERF-001, NFR-ACC-001 SHALL CONTINUE TO hold.

## Risks

- The list of what champions can do comes with the app for patch 16.24. A champion that is newer than the app counts neither for nor against anything, until the source has answered (SCOUT-028.S2).
- SCOUT-025, SCOUT-026 and SCOUT-028 are written against the texts of CR-0019, which is verified and not closed yet. CR-0019 has to be closed first.

## Other spec updates

- `design/screens.md`: SCR-facts, SCR-match. `tech/architecture.md` and ADR-0003: the list comes with the app, and is renewed for each patch. `product/assumptions.md`. Written while building.

## History

- 2026-12-30 opened from the notes of the boss; the way of doing it was told on 2026-12-29
- 2026-12-31 verified; the boss has not tried it yet
