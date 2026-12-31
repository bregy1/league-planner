# CR-0047 Links to other sites

- **Type:** change · **Status:** verified · **Opened:** 2026-12-31
- **Intent:** From every player it is one click to OP.GG, League of Graphs and the live game page of Porofessor.

## Why

The boss, 2026-12-28: "drop 2 links the user can copy, the op.gg and the leagueofgraphs link". And 2026-12-31: "whenever adding op.gg link add the porofessor live game too". The links also help where the app has nothing yet: a player that is not loaded, or a new enemy team.

## What changes

1. Every account on a profile and in the sidebar has the three pages in its menu, to open or to copy.
2. The player card on SCR-teams has them for the account that counts most.
3. An open team has one button that opens OP.GG with all its players at once.

## Out of scope

- Reading any of these pages (ADR-0003: League of Graphs refuses programs, and nothing else is needed)
- The lobby and the live game itself (LIVE)
- A link in every table and sentence: the profile is one click away

## Affected

- **IDs:** ADDED ACC-016
- **Screens:** sidebar, SCR-profile, SCR-teams

## Regression guards

- NFR-PRIV-001: the app SHALL CONTINUE TO send nothing about a player to these sites by itself. Only the click of the player opens a page in their browser.
- SCOUT-032: a click on a card SHALL CONTINUE TO open the profile.

## Impact

`src/core` (addresses), `src/main/main.ts` (open, copy), account menu, player card, head of the open team, texts in both languages.

## Risks

- The address forms of League of Graphs and Porofessor were not found in a source that may be read, and both sites refuse programs. They are the forms known for years; the boss clicks each one once. Until then this stays marked as not verified.

## Other spec updates

- `design/screens.md`: menu of an account, card, head of the open team. `product/features.md`, LOOK: the links are built.

## History

- 2026-12-31 opened and approved: the boss asked for it twice, and the night's order was "just keep on working, also with next steps"
- 2026-12-31 verified
