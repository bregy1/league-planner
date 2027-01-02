# Tasks of CR-0118

- [x] **T01 Who is a guest, until when, and what goes with them** · tests first
  - **Covers:** LOOK-003, LOOK-004, LOOK-006
  - **Touches:** `src/core/guest.ts`, `src/data/schema.ts`, `src/data/guests.ts`, `src/data/teams.ts`, `src/data/exchange.ts`, `src/data/strengths.ts`
- [x] **T02 Look up, load and update** · tests first
  - **Covers:** LOOK-001, LOOK-002, LOOK-005, SET-028.S8
  - **Touches:** `src/main/guests.ts`, `src/main/teamLoad.ts`, `src/main/service.ts`, `src/main/refresh.ts`, `src/main/main.ts`
- [x] **T03 The page and the profile in all their states** · tests with it
  - **Covers:** LOOK-001 to LOOK-006
  - **Touches:** `src/ui/pages/Guests.tsx`, `src/ui/guests/`, `src/ui/pages/Profile.tsx`, `src/ui/App.tsx`, `src/ui/Shell.tsx`
- [x] **T04 Docs, About** · manager
  - **Covers:** LOOK-001, LOOK-003
- [x] **T05 Verify** · manager

## Fix tasks (from /spec-verify)

None.

## Verify log

- 2027-01-02 08:20 · converged · missing 0 · partial 0 · contradicts 0 · unrequested 0 · lint 0 · tests 382/382 (logic 197, app 185; whole logic folder 2261 at e2d0aa2) · HEAD de3495e clean
