# Tasks of CR-0087

- [x] **T01 Who writes, and the live match, in the shared tables** · postgres
  - **Covers:** TEAM-008.S1 to S3, S5, S6
- [x] **T02 The short look and when it is taken** · backend, after T01
  - **Covers:** TEAM-011.S1 to S6, TEAM-008.S4, S7
- [x] **T03 The line over the match, and who may enter** · frontend, after T02
  - **Covers:** TEAM-008.S2 to S6, S8
- [x] **T04 Docs and `tech/sharing.md`** · manager, after T03
- [x] **T05 Verify, with pictures in both languages** · manager

## Fix tasks (from /spec-verify)

- [x] **F01 A live match beside another program** · the League client is in front while the draft runs, so the app went silent (TEAM-011.S3, A-390)
- [x] **F02 The order of the players** · was there before this change: after an app had taken players away, one that somebody else put in between could stand in another place there (TEAM-007.S1). The random test failed in 4 of 36 runs, and in none of 60 afterwards

## Verify log

- 2027-01-01 22:17 · converged · missing 0 · partial 0 · contradicts 0 · unrequested 0 · lint 0 · tests 2211/2211 (the whole sets on 92f2869, three outdated steps and what changed after it again on 7bfff9d) · HEAD 7bfff9d clean
