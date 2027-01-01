# Tasks of CR-0075

- [x] **T01 The code: make, read, keep encrypted, never show** · backend
  - **Covers:** TEAM-001.S2, S4 · **Touches:** `src/core/activation.ts`, `src/main/keyStore.ts`, `src/main/log.ts`
- [x] **T02 Tables, rights, triggers, the function for logins, versions of the tables** · postgres
  - **Covers:** TEAM-012.S2, TEAM-013.S1 to S3 · **Touches:** `src/data/shared/`
- [x] **T03 Setting up, making, trying and blocking codes** · backend, after T01 and T02
  - **Covers:** TEAM-012.S1 to S7 · **Touches:** `src/main/sharing.ts`, `main.ts`, `preload.ts`
- [x] **T04 Entering a code, who I am, blocked and outdated** · backend, after T03
  - **Covers:** TEAM-001.S1 to S6, TEAM-003.S1 to S4
- [x] **T05 The box in the settings, the part for the owner, the second way on the first page** · frontend, after T04
  - **Covers:** TEAM-001.S1 to S7, TEAM-003.S5, TEAM-012
- [x] **T06 Security review** · security-auditor: nothing critical; nine findings, all fixed or written into `tech/sharing.md`
- [x] **T07 Verify, with pictures in both languages** · manager

## Fix tasks (from /spec-verify)

None yet.

## Verify log

- 2027-01-01 22:17 · converged · missing 0 · partial 0 · contradicts 0 · unrequested 0 · lint 0 · tests 2211/2211 (the whole sets on 92f2869, three outdated steps and what changed after it again on 7bfff9d) · HEAD 7bfff9d clean
