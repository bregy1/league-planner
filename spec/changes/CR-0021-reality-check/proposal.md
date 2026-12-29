# CR-0021 Reality check

- **Type:** baseline · **Status:** verified · **Opened:** 2026-12-29
- **Intent:** A page of its own that says with a wink how much of my life went into this game.

## Why

The boss, 2026-12-29: "A summary of estimated play time … What ever makes sense and is a reality check … It should add funny texts to it"; and later on the same day: "it is its own page, just uses existing data … Safe and easy feature in my eyes, so we squeeze it in, in parallel."

## Affected

- **IDs:** REAL-001 to REAL-004
- **Screens:** SCR-reality (new)

## Regression guards

- NFR-PERF-001: the pages SHALL CONTINUE TO react at once while the numbers are worked out. (test: `tests/app/speed.spec.ts`)
- ACC-009: the games SHALL CONTINUE TO be stored as they are; nothing about them is written.
- NFR-OFFL-001: nothing new asks a source.

## Impact

Nothing that exists changes, apart from one more entry in the sidebar of the area Solo. The result is one small record, kept with the data and moved along when the folder is changed (SET-010).

## Risks

- Unpacking some thousand stored answers takes seconds. It has to happen in small parts, like the count of the damage, so that nothing stands still.

## Other spec updates

- `design/screens.md`: SCR-reality Reality check, sidebar of the area Solo, last group "Me"; states: before the first click, working, result, no games.

## History

- 2026-12-29 opened; the go of the boss is in the notes, the details are assumptions (A-124)
- 2026-12-29 verified; the boss has not tried it yet
