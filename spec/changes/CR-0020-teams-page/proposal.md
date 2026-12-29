# CR-0020 One open team on the page Teams

- **Type:** change · **Status:** verified · **Opened:** 2026-12-29
- **Intent:** On the page Teams one team is open at a time, and its players can be told apart at a glance.

## Why

The boss, 2026-12-29: "The players should be more differentiated, I can barely see a visual difference. Add an icon instead of the lane text … accounts text in gold tiny bit smaller and probably cursive … a bit more subtle"; "this whole teams section is hard to overview, all looks very similar and all is super bloated together"; and before: "the teams section needs also a detail panel, so I can like open a team". Mockup `design/mockups/teams.html`, answer: "Build it".

## Affected

- **IDs:** ADDED SCOUT-031, SCOUT-032 · MODIFIED SCOUT-005, SCOUT-007
- **Screens:** SCR-teams

## Regression guards

- SCOUT-001 to SCOUT-004, SCOUT-008, SCOUT-009, SCOUT-011, SCOUT-022, SCOUT-024: entering, changing, renewing, loading the season, archiving, deleting, roles and the captain SHALL CONTINUE TO work, only their place changes.
- NFR-ACC-001: roles, states and the open team SHALL CONTINUE TO be readable without colour and by a screen reader.
- NFR-OFFL-001: the page SHALL CONTINUE TO work without internet, also without the pictures.

## Other spec updates

- `design/screens.md`: SCR-teams. `design/tokens.md`: the five symbols of the roles, own drawings. Written while building.

## History

- 2026-12-29 opened and approved by the boss with the mockup
- 2026-12-29 verified; the boss has not tried it yet
