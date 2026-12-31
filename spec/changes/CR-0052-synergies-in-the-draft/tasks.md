# Tasks of CR-0052

| Wave | Tasks |
|---|---|
| 1 | T01 |
| 2 | T02 |

## Tasks

- [x] **T01 Points, gaps and reasons in the draft** · backend-developer
  - **Covers:** SYN-010, SYN-011, and SYN-007 for our team in the draft (published together with CR-0049)
  - **Touches:** `src/core/advice.ts`, `src/core/synergy.ts`, `src/core/teamCheck.ts`, `src/main/` (fixtures), `src/ui/matches/`, the topic "Pick advice" in `src/ui/maths/`, texts, `tests/logic`, `tests/app`
- [x] **T02 Verify** · code-reviewer

## Fix tasks (from /spec-verify)

### Fix round 1 — review on 2026-12-31

- [x] **T03 A clear pick stays, close is measured from the highest, unknown labels say nothing**
  - **Covers:** SYN-007.S5, SYN-010.S1, S2, S7, S8, SYN-011.S4, A-276, A-280
  - **Gap:** contradicts — `src/core/advice.ts` — a champion that stood first for a gap was the measure of "too close to call", so one 3.8 points behind was listed as close; a clear pick lost its name; "best for them" with nothing known about the others

## Verify log

- 2026-12-31 08:55 · converged · missing 0 · partial 0 · contradicts 0 · unrequested 0 · lint 0 · tests 1413/1413 · HEAD a8dad3d clean
