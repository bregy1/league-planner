# CR-0036 A log that explains a fault

- **Type:** change · **Status:** verified · **Opened:** 2026-12-31
- **Intent:** After a fault or a crash the player copies one text, and whoever reads it, a person or an AI, sees what the app did before.

## Why

The boss, 2026-12-31: "We want proper logging, in a way that we can copy the log and give it to an AI to let it analyse and fix it right away. If it is more efficient to at least add the log statements already during development, then take it earlier." And: "Just keep some MB of it and rotate, no filling up the disk, but seeing the last hours to see the crash. After a crash, also save a crash log."

Taken earlier than point 8: every part that is built from now on writes its own lines.

## What changes

1. The log gets the steps of the app, not only its failures: start, page, loading, sources, what took long.
2. The log is two files of at most 2 MB. A full one becomes the older one, and the one before that goes.
3. A crash leaves a file of its own with the fault and the last 200 lines. The last five are kept.
4. SCR-settings gets "Copy for an AI" next to "Open log folder".

## Affected

- **IDs:** ADDED SET-015, SET-016, SET-017 · MODIFIED SET-014
- **Screens:** SCR-settings, and the message after a crash in SCR-shell

## Regression guards

- SET-014.S1: the log SHALL CONTINUE TO hold no key, no Riot ID and no address with one of them.
- NFR-PERF-001: writing lines SHALL CONTINUE TO leave the pages as quick as they are.

## Impact

`src/main/log.ts`, `src/main/main.ts` and the services that load, `src/main/preload.ts`, `src/ui/pages/Settings.tsx`, both languages, `tests/logic/log.test.ts`, `tests/app`.

## Risks

- A free text could carry a name into the log. So a line has a fixed word and numbers only, as today, and a test feeds every place with names and a key and looks for them in the file.

## Other spec updates

- `product/assumptions.md`: A-118 changes, A-164.

## History

- 2026-12-31 opened and approved: the boss asked for exactly this
- 2026-12-31 verified
