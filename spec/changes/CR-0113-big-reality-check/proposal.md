# CR-0113 The big reality check

- **Type:** change · **Status:** verified · **Opened:** 2027-01-02
- **Intent:** SCR-reality becomes a fun and very eye-opening walk through everything the player ever did in this game, in chapters with one large number and one large picture each.

## Why

The boss, 2027-01-02: "the reality check, make sure to use all games available. Could also categorise, so many hours of aram, so many hours normal, so many hours total playtime. Can make the page bigger, make sections like in the docs, use space for some bigger things, show graphics, make it nicely looking. … Write the clear goal of a fun and very eye opening experience. NO negative like 'red hours', 'too many hours' or whatever."

**The goal in one sentence:** in every chapter the player thinks "no way!" and laughs, and never feels judged.

Mockup: `spec/design/mockups/reality-check.html`, reviewed twice (`notes/2027-01-02-reality-check.md`).

## Affected

- MODIFIED REAL-001, REAL-002, REAL-004 (CR-0033), REAL-003 (living spec), ACC-017 (CR-0059), SET-018 (CR-0107).
- ADDED REAL-005 to REAL-012.
- **Screens:** SCR-reality.

## Regression guards

- REAL-002.S3: a game of two own accounts SHALL CONTINUE TO count its time once.
- REAL-001.S5: every other page SHALL CONTINUE TO be usable while it is worked out.
- STAT-034.S2: games in other modes SHALL CONTINUE TO count in no statistic outside of SCR-reality.
- ACC-017.S3: ranked games SHALL CONTINUE TO be loaded before normals.
- NFR-PERF-001: the page SHALL CONTINUE TO open in 200 ms.
- No name of another player SHALL be kept or shown by this page.

## Risks

- The result kept by an older version cannot be read: the page is as before the first click, and one click fills it.
- Loading all normals of an account with many games takes an hour or more, because of Riot's limits. It runs after everything else and can be stopped.

## Other spec updates

- `design/screens.md`: SCR-reality with its chapters.
- `product/other-modes.md`, MODE-002.S2 (draft): SCR-reality counts all modes itself.
- `product/assumptions.md`: A-124 is replaced by A-454 to A-460.
- `product/reality-check.md`, "Out of scope": "An estimate for normal games, ARAM and earlier years" goes, REAL-011 makes one.

## Impact

- `src/core/reality.ts`, `src/data/reality.ts`, `src/main/reality.ts`, `src/main/normalLoad.ts`, `src/ui/pages/Reality.tsx` and a folder `src/ui/reality/`, `src/ui/reality.css`, texts in both languages. Tests: `reality.test.ts`, `reality.spec.ts`, the normals in `normals`-tests.

## History

- 2027-01-02 opened and approved: the boss asked for it, with the order "make a mockup, then let a subagent look over it …, do some iteration and go for it"
- 2027-01-02 verified
