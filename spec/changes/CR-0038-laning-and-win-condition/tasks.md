# Tasks of CR-0038

| Wave | Tasks |
|---|---|
| 1 | T01 |
| 2 | T02 |
| 3 | T03 |

## Tasks

- [x] **T01 Lanes from the stored matches** · backend-developer
  - **Covers:** the numbers of SCOUT-042 (S2, S3, S4, S7, S8), SCOUT-043, SCOUT-044, SCOUT-026, without a page
  - **Touches:** `src/data/schema.ts`, `src/data/store.ts`, new `src/core/laning.ts`, `src/core/winCondition.ts`, `src/core/plan.ts`, tests in `tests/logic`
- [x] **T02 Map in the draft, plan after ten picks, names in texts** · backend-developer, after CR-0026
  - **Covers:** SCOUT-026, SCOUT-042 to SCOUT-044, SCOUT-047
  - **Touches:** `src/main/draft.ts`, `src/ui/matches`, `src/ui/facts`, both languages, tests in `tests/app`
- [x] **T03 Verify** · code-reviewer

## Fix tasks (from /spec-verify)

### Fix round 1 (review of 2026-12-31)

- [x] **T04 Nothing the numbers do not carry** · backend-developer
  - **Covers:** SCOUT-026.S9, SCOUT-042.S6, S8, SCOUT-043.S4 to S6, SCOUT-044.S2, S4, S5, S8 to S12
  - **Gap:** contradicts: "best matchups" for a pick without them; "14% WR left" although a lane is won; a plan or a gank on a lane the map calls lost; drakes from a near coinflip; "Stop it" without their plan; "scale" beside "they outscale"; a player who mostly loses on the champion named as the one to play through or to fear; a record from a handful of games as a reason; "play through" and plan B naming the same player

## Verify log

- 2026-12-31 08:11 · converged · missing 0 · partial 0 · contradicts 0 · unrequested 0 · lint 0 · tests 1334/1334 · HEAD 4e439d1 clean
