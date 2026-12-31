# CR-0056 The prompt says that bans count for one game

- **Type:** change
- **Status:** verified
- **Opened:** 2026-12-31
- **Intent:** The prompt of the AI analysis says that the bans of an earlier game are over.

## Why

The prompt of the finished app, with invented teams, was given to two AI models on 2026-12-31. All three answers could be read, but the smaller model took the bans of game 1 for bans of the whole match: "banned by them, so he is out". In a fearless match only picks are gone.

## Affected

- MODIFIED: ASK-001 (S3)

## Regression guards

- ASK-001: WHEN a fearless match is not over, THE SYSTEM SHALL CONTINUE TO name the champions that are gone. (ASK-001.S3; test: `tests/logic/ask.test.ts`)
- ASK-001: WHEN the day of the match is past, THE SYSTEM SHALL CONTINUE TO say nothing about what is gone or open. (ASK-001.S3; test: `tests/logic/ask.test.ts`)

## Impact

Found by searching for `ASK-001` and `Their bans`: `src/core/ask.ts`, `tests/logic/ask.test.ts`. The prompt gets one line longer. No stored data and no page changes.

## Open points

None.

## History

- 2026-12-31 opened and approved under the standing permission of the boss for small, reversible choices
- 2026-12-31 verified
