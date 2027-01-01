# Tasks of CR-0071

- [x] **T01 Tests from the scenarios, then the two hours for the own accounts and the own team** · backend-developer
  - **Covers:** ACC-008.S1 to S8, SCOUT-008.S5
- [x] **T02 What counts as opened, the look at it, and the days in a row** · backend-developer
  - **Covers:** SCOUT-008.S1 to S4, S6, S7, SCOUT-051.S1 to S4
- [x] **T03 Review** · code-reviewer
- [x] **T04 Verify** · manager

## Fix tasks (from /spec-verify)

From the review, approved with fixes; all done.

- [x] **F01** "Three more days" are calendar days: the scenario says so, and a test keeps the app closed on two of them (SCOUT-051.S1).
- [x] **F02** A clock that was set back stopped the automatic refresh: looks from the future are due, pauses too far ahead are dropped (ACC-008.S6).
- [x] **F03** The player page showed the age of the team's oldest look, not of the player's own (SCOUT-008.S6).
- [x] **F04** An automatic update now takes the other own accounts along that are more than an hour old (ACC-008.S2).
- [x] **F05** Opening a page restarted a running load, which threw away lists and retried failures; it is not disturbed now (SCOUT-008.S1).
- [x] **F06** An account in two teams could start a load every minute for nothing (SCOUT-008.S5).
- [x] **F07** An error that is not from Riot repeated the same requests every minute: 30 minutes pause (ACC-008.S8).
- [x] **F08** Server errors: once after 5 minutes, then after two hours (ACC-008.S8).
- [x] **F09** "Update" during an automatic update made the next one look again at accounts already looked at (ACC-008.S5).
- [x] **F10** Opening a page changed `updatedAt` of accounts (SCOUT-051).
- [x] **F11** A page left open over midnight now counts for the new day (SCOUT-051.S1).
- [x] **F12** Tests added for a match, Face-off, the age shown meanwhile and no sign with nothing due; the Teams page now shows the age while it looks (SCOUT-008.S1, S6, SET-028.S1).
- [x] **F13** A-101, SCOUT-009.S8 and SCOUT-022.S4 said the old rule; SCOUT-009.S9 was still right.

## Verify log

- 2027-01-01 18:14 · converged · missing 0 · partial 0 · contradicts 0 · unrequested 0 · lint 0 · tests 1974/1974 (one speed test repeated alone) · HEAD ef1abb0 clean
