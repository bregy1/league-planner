# Tasks of CR-0051

| Wave | Tasks |
|---|---|
| 1 | T01 |
| 2 | T02 |

## Tasks

- [x] **T01 Prompt, answer and page** · backend-developer
  - **Covers:** ASK-001 to ASK-005
  - **Touches:** new `src/core/ask.ts`, `src/data/schema.ts` with a migration, `src/data/`, `src/main/` (own service), `types.ts`, `inputs.ts`, `preload.ts`, new `src/ui/ask/`, the parts of `src/ui/pages/Facts.tsx`, texts `*.ask.json`, `tests/logic/ask.test.ts`, `tests/app/ask.spec.ts`
- [x] **T02 Verify** · code-reviewer

## Fix tasks (from /spec-verify)

### Fix round 1 (review of 2026-12-31)

- [x] **T03 The prompt is no answer, and "never played" is true** · backend-developer
  - **Covers:** ASK-001.S3, S8, ASK-002.S2, ASK-003.S1, S7, ASK-004.S2, S7, S8, ASK-005.S1
  - **Gap:** contradicts: the app accepts its own prompt; "never played" without data or for a substitute's champion; numbers without a name; champions gone from an old match; names with an "s"; "Undo" with five analyses

## Verify log

- 2026-12-31 08:11 · converged · missing 0 · partial 0 · contradicts 0 · unrequested 0 · lint 0 · tests 1334/1334 · HEAD 4e439d1 clean
