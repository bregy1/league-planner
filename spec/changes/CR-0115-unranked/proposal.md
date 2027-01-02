# CR-0115 Normals, ARAM and Arena on a page of their own

- **Type:** baseline · **Status:** verified · **Opened:** 2027-01-02
- **Intent:** a page "Unranked" shows how the player does in normals, ARAM and Arena, without any of it counting elsewhere.

## Why

The boss, 2026-12-30: "I want to add, at the end, normal and aram and arena overview. Since we have the reality check page now right", and "Per default these are not counted into statistics". On 2027-01-02: "I am gone for some hours, just keep building features".

## Affected

- IN SCOPE MODE-001 to MODE-006. The draft was changed before building: Arena also has teams of three (most games today), the hours already stand in the reality check, and there is no loading by mode, because "Get them all" brings every mode.
- MODIFIED SET-018: the docs explain the page as well. The boss, 2027-01-01: "Dont forget to keep the math page and docs up to date!"

## Other spec updates

- `design/screens.md`: SCR-modes, and its place in the sidebar.
- `product/features.md`: the row and the part MODE.

## Regression guards

- STAT-034.S2: no number on any other page SHALL CONTINUE TO change with these games (test: `apart.test.ts`).
- SCOUT-021.S4: the accounts SHALL CONTINUE TO have their box on every page of Solo that counts them.
- REAL-012, ACC-017: the loading SHALL CONTINUE TO work from the list of games and from the reality check.

## Impact

- New: `src/core/modes.ts`, `src/main/modes.ts`, `src/ui/pages/Modes.tsx`, `src/ui/modes/`, texts `{en,de}.modes.json`.
- Changed: `store.ts` (partners and number of teams of an Arena game), the sidebar, About, Docs.
- Tests: `modes.test.ts`, `app/modes.spec.ts`; the tests that list all pages.
- Nothing new is stored and nothing else is asked of Riot.

## Risks

- Whether Riot's duration of an Arena game ends when the own team is out is not known. It counts as it is, as in the reality check.

## History

- 2027-01-02 opened and approved: the boss asked for it, and wants the work to go on
- 2027-01-02 verified
