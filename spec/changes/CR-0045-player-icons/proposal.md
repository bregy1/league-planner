# CR-0045 Player icons

- **Status:** verified · **Type:** change · **Opened:** 2026-12-31

## Intent

A player is recognised by the icon they have in the League client.

## Why

The boss, 2026-12-29: "Icons of the players of the own team, or a place to set custom ones in each profile. Not urgent, let a subagent just do it in parallel maybe." The same night: "The players should be more differentiated, I can barely see a visual difference."

## Scope

- Icon of the main account at the head of a profile, on the cards of the page Teams and of the part "Players" on Face-off, for both teams
- The number of the icon comes from the newest stored match, exactly like the level (ACC-015); no request to Riot
- The picture comes from Data Dragon, once, and is then kept on this PC like the champion pictures (NFR-OFFL-001)

## Out of scope

- An own picture for a player: the icon of the client may be enough; if not, it can be added later
- Icons in tables, in the draft and in sentences: there the lane icon stands (SCOUT-047)

## Affected

- **IDs:** ADDED STAT-031
- **Screens:** SCR-overview (profile), SCR-teams, SCR-facts

## Regression guards

- ACC-015.S6: THE SYSTEM SHALL CONTINUE TO show the level of the newest match, also for accounts whose matches were stored before.
- NFR-OFFL-001.S2: THE SYSTEM SHALL CONTINUE TO fetch every champion picture only once.

## Impact

`src/data/schema.ts` (icon beside the level), `src/data/store.ts` (`noteLevels`, `fillLevels`), `src/sources/dataDragon.ts`, `src/main/pictures.ts`, the head of the profile, `src/ui/teams`, `src/ui/comparison`. Built after CR-0041, which touches the same head.

## Risks

A very new icon may be missing at Data Dragon until the next patch; then the first letter of the name stands there.

## History

- 2026-12-31 opened and approved: asked for by the boss, small and easily changed
- 2026-12-31 verified
