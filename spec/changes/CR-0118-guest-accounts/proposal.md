# CR-0118 Guest accounts: look at somebody else the same way

- **Type:** baseline · **Status:** verified · **Opened:** 2027-01-02
- **Intent:** enter any Riot ID and see this player on the same page as my own accounts, without them ever counting in my numbers.

## Why

The boss, 2026-12-28: other people's accounts with the same numbers and the same look as the own ones, kept or deleted by themselves after some days. It is the last of the later things. On 2027-01-02: "i am gone for some hours, just keep building features".

## Affected

- IN SCOPE LOOK-001 to LOOK-006. The three questions of the preview are answered with the recommendation and written down as A-483 to A-485, so the boss can still turn them round.
- MODIFIED SCOUT-010: the pages about guests are the one exception outside of the area Team.
- MODIFIED SET-028: the quiet sign in the status bar names a guest that is being loaded.

## Other spec updates

- `design/screens.md`: SCR-guests, and its place in the sidebar.
- `product/features.md`: the row and the part LOOK.

## Regression guards

- SCOUT-010: no number, list or advice outside of the pages about guests SHALL change because of a guest (SCOUT-010.S1; tests: `tests/logic/apart.test.ts` runs its comparison with guests as well).
- TEAM-004: only matches of own accounts and of teams SHALL CONTINUE TO be shared (test: `tests/logic/guests.test.ts`, LOOK-003.S4).
- SCOUT-008: teams SHALL CONTINUE TO be looked at every two hours, and never wait for a guest that is not open.
- ACC-011: the limits of Riot SHALL CONTINUE TO be kept.
- SCOUT-037: the profile of a player of a team SHALL CONTINUE TO look and work as before.

## Impact

- New: `src/data/guests.ts`, `src/main/guests.ts`, `src/core/guest.ts`, `src/ui/pages/Guests.tsx`, `src/ui/guests/`, texts `{en,de}.guests.json`, two tables in the local database (migration 0035).
- Changed: `src/main/teamLoad.ts` (guests stand in the same row of things to load), `src/data/teams.ts` and `src/data/exchange.ts` (whose accounts stay, whose are shared), the profile, the sidebar, About, Docs.
- Nothing changes in the shared database.

## Risks

- A guest is deleted by the app itself. It happens only to guests that are not kept, 14 days after the last look, and the page names who is gone with a way to get them back.
- A guest who also plays in a team, or in my own games, shares stored games with them. Deleting one must leave the games of the others.

## History

- 2027-01-02 wording of LOOK-003.S1 and LOOK-004.S4 made exact after the review: a game that is loaded only for a guest does not count for a player of a team who was in it, until the team loads it; A-490 to A-492 added
- 2027-01-02 opened and approved: the boss asked for it, and wants the work to go on
- 2027-01-02 verified
