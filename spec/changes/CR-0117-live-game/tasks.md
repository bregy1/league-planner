# Tasks of CR-0117

- [ ] **T01 Lanes, labels and the call** · tests first
  - **Covers:** LIVE-003, LIVE-004, LIVE-005
  - **Touches:** `src/core/live.ts`
- [ ] **T02 Find the game, ask for ten players** · tests first
  - **Covers:** LIVE-001, LIVE-002, LIVE-007, LIVE-008, LIVE-009
  - **Touches:** `src/sources/riot.ts`, `src/main/liveGame.ts`, `tests/fakeRiot.ts`
- [ ] **T03 The page in all its states** · tests with it
  - **Covers:** LIVE-001 to LIVE-009
  - **Touches:** `src/ui/pages/LiveGame.tsx`, `src/ui/liveGame/`, `src/ui/Shell.tsx`, `src/ui/App.tsx`
- [ ] **T04 Docs, About** · manager
  - **Covers:** SET-018
- [ ] **T05 Verify** · manager

## Fix tasks (from /spec-verify)

From an independent review on 2027-01-02, before the first commit:

- [ ] **T06 A new key, a dropped connection and a double click while a game is shown** · LIVE-001.S2, S7, S8, LIVE-002.S6 · `src/main/liveGame.ts`
  - **Gap:** contradicts: "Game over" after a change of the key, missing numbers waited for 2 minutes, "No game found" while a second look was still running, and the game of an account that is not ticked any more stayed
- [ ] **T07 The unclear opponent in the bot lane, the note against the same champion, the links after the game** · LIVE-004.S3, LIVE-004.S6, LIVE-006.S3 · `src/ui/liveGame/`, `src/main/liveGame.ts`
  - **Gap:** partial

## Verify log
