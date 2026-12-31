# CR-0018 Details after the first use

- **Type:** change · **Status:** verified · **Opened:** 2026-12-29
- **Intent:** What the boss stumbled over while using the app works the way they expect.

## Why

`notes/2026-12-29-feedback-matches.md`, both rounds: small things in the counter pick, the tables, the settings, the teams, the matches and the draft tool that need no mockup. The boss: "Now a lot of detail work and we will be good."

## Affected

- **IDs:** MODIFIED CNTR-005, CNTR-006, SET-005, SCOUT-004, MATCH-002, MATCH-006, DRAFT-009, DRAFT-010, DRAFT-012, DRAFT-015 · ADDED SET-013, SET-014, CNTR-014, SCOUT-024
- **Screens:** SCR-counter, SCR-settings, SCR-teams, SCR-matches, SCR-match, and every page with a table

## Regression guards

- NFR-ACC-001: every page SHALL CONTINUE TO work by keyboard, with contrast and without colour.
- The pages SHALL CONTINUE TO fit into the window at every size without scrolling sideways (tests/app/access.spec.ts).
- DRAFT-001, DRAFT-012.S5: the number of a recommendation SHALL CONTINUE TO be the sum of its parts.
- NFR-PRIV-001, NFR-SEC-001: nothing SHALL be sent anywhere new; no key and no Riot ID SHALL be written into the log.
- STAT-013.S1 to S4: the breakdown SHALL CONTINUE TO sort as it does.

## Risks

- One new column in the data file (captain), added by a migration; nothing is lost.

## Other spec updates

- `design/screens.md`: the changed pages. `product/assumptions.md`: A-115 to A-120, written while building.

## History

- 2026-12-29 opened and approved: asked for by the boss; assumptions reported to them
- 2026-12-29 verified: every scenario has a test, the whole suite passes. To be closed once the boss has tried it
- 2026-12-31 SET-005.S5 added: "Update" asks Data Dragon again after an error; before, one failed picture showed it as failing until the next day
