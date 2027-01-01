# CR-0081 What steers a page stays at the top

- **Type:** change · **Status:** verified · **Opened:** 2027-01-01
- **Intent:** On every page the tabs, filters and column headings stay in view while only the content scrolls.

## Why

The boss, 2027-01-01, with a picture of the row "What we can play | All, Blindable, Counter picks" in Face-off: "That should also be sticky. Make sure that you go through the pages and apply sticky headers where it makes sense! Make only the body of the pages scrollable, otherwise super annoying since pages get big."

## What changes

| Page | Stayed already | Stays now too |
|---|---|---|
| Champion pool, a champion opened from it | nothing | the head with the name, the way back and the filters |
| Face-off, "Champions" | the parts | the row "What we can play", "All", "Blindable", "Counter picks" |
| Synergies, all parts | the parts | the filters, and the headings of the tables |
| Matches, a match, Teams, Champion labels, Maths, Reality check, Settings | the head | - |
| Profile, Strengths, Counter pick, Blind pick | the tabs | - |

Every row knows how high the ones above it are, also where they need two lines in a narrow window. Until now a fixed height was assumed, so in a narrow window the choice of the role was partly covered by the parts.

Long tables keep scrolling in a box of their own (SET-013, the wish of the boss of 2026-12-29).

## Regression guards

- SCOUT-052: the rows of tabs in the area Team SHALL CONTINUE TO stay, and the keyboard never to go behind them.
- STAT-021: the picture SHALL CONTINUE TO begin at the top, behind the head of the page.
- NFR-PERF-001: switching SHALL CONTINUE TO take at most 200 ms.

## Impact

New `src/ui/stays.ts`; `PageBar.tsx`, `Parts.tsx`, the heads of the pages, `Pool.tsx` (Face-off), `src/ui/synergies/`, the style files. Tests: `stickyTabs.spec.ts`.

## Other spec updates

- `design/direction.md`, rule 4: what steers a page stays at the top while it scrolls.

## History

- 2027-01-01 opened and approved: the wish of the boss
- 2027-01-01 verified
