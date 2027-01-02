# Delta of CR-0116

## MODIFIED

### STAT-040 Strength, weakness or even
- **Status:** approved · **Priority:** MVP · **Since:** CR-0067
- **Requirement:** THE SYSTEM SHALL call a measure a strength or a weakness only when its distance to the lane opponents is large enough and holds, and else say "even" or "few games".
- **Rationale:** Tested on about 20,000 pairs of lane opponents: of the statements from 20 games in one role 87% were confirmed by the other games of the same player, from 40 games 88% (`notes/2026-12-31-strengths.md`). The distance has to be larger with fewer games, so there are fewer statements, not worse ones. Solo kills alone were confirmed in 68% from 20 games and in 81% from 40. The boss, 2027-01-01: "make the threshold 20 games", and then: "stick 40 with solo kills".
- **Scenarios:**
  - **S1** Given the measures, then they are: lane clearly won, early takedowns, CS at 10, solo kills · CS per minute after 10 · objective participation · vision score per minute, wards placed, control wards, wards cleared · deaths, kill participation; in the groups Lane, Mid to late, Objectives, Vision and Fights.
  - **S2** Given a role in which a measure says nothing, then it is not in the list: CS for support, solo kills for jungle and support, objective participation for top and jungle.
  - **S3** Given 20 games or more, for solo kills 40, when the average difference in one game is at least 0.15 of the usual spread of this role, is at least 2.5 times as large as its own uncertainty, and has the same sign with at least 0.10 when won and lost games count the same, then it is a strength or a weakness.
  - **S4** Given that many games and one of these is not met, then the measure is "even".
  - **S5** Given fewer than 20 games with this measure, for solo kills fewer than 40, then it says "few games", with no verdict and no worth.
  - **S6** Given a measure, then its row has my average, theirs, where the difference lies with its likely range, what it is worth in win rate points, and the verdict as a word, not only as a colour.
  - **S7** Given fewer deaths than the opponents, then this is ahead, as everywhere a higher place is better.
  - **S8** Given the last 30 games and at least 30 before them, when control wards are a weakness and clearly better lately, then the row says "better" with both numbers; of every other measure, and of anything that got worse, it says nothing.
  - **S9** Given solo kills, then the number beside mine is what is usual in this role, and the row says "usual in this role" and not "opponents", because the solo kills of the one opponent say nothing about the lane.
  - **S10** Given stored games that are still to be gone through after an update of the app, then the page says how many are left, and its numbers grow by themselves.
  - **S11** Given more wards placed than the opponents, then this is "even" and never a strength: of 40 such cases only 60% held in the other games, and 23% turned.
- **Depends on:** STAT-039
