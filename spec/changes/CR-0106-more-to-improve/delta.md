# Delta of CR-0106

## ADDED

### STAT-047 Objectives and wards placed
- **Status:** approved · **Priority:** MVP · **Since:** CR-0106
- **Requirement:** THE SYSTEM SHALL measure in how many of the objectives of the own team a player had a part, and how many wards a player places, both against the lane opponent.
- **Rationale:** The boss, 2027-01-02: "idea is to see something to be improved". Tested on about 4,000 matches: weaknesses in the objectives were there again in 8 of 8 cases, but of only 2 people, and in wards placed in 41 cases of 4 people (`notes/2027-01-02-strengths-in-words.md`).
- **Scenarios:**
  - **S1** Given mid, bot or support, then the measure is the share of the drakes, of the grubs and heralds and of the Barons of the own team with a kill or an assist, each kind against what is usual in the role, minus the same of the lane opponent; so a win with many Barons, where nearly everybody is, is no strength.
  - **S2** Given top or jungle, then it is not measured: for top there are too few games to know what is usual, and a jungler is always there.
  - **S3** Given an answer of Riot without one of these values, then the measure is not known for this game, and is never counted as 0; given a team that took no objective, then it is not known either.
  - **S4** Given games that an earlier version of the app has measured, when the app goes through them once more, then their earlier numbers stay on the pages, the new ones appear by themselves, and the window can be used meanwhile.
  - **S5** Given the objectives are shown, then both numbers are the share of all objectives of the own team over all these games.
  - **S6** Given any role, then wards placed is a measure: shown for one game, compared per 10 minutes.
- **Depends on:** STAT-039, STAT-040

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
  - **S8** Given the last 30 games and at least 30 before them, then a weakness says "better", "worse" or "no clear change" against the games before.
  - **S9** Given solo kills, then the number beside mine is what is usual in this role, and the row says "usual in this role" and not "opponents", because the solo kills of the one opponent say nothing about the lane.
  - **S10** Given stored games that are still to be gone through after an update of the app, then the page says how many are left, and its numbers grow by themselves.
  - **S11** Given more wards placed than the opponents, then this is "even" and never a strength: of 40 such cases only 60% held in the other games, and 23% turned.
- **Depends on:** STAT-039

### STAT-041 Work on this first
- **Status:** approved · **Priority:** MVP · **Since:** CR-0067
- **Requirement:** THE SYSTEM SHALL name at the top of the page up to three weaknesses, the one worth most in win rate first, each as a call in one line.
- **Rationale:** The boss, 2026-12-31: "player can have a look and see what he should improve."
- **Scenarios:**
  - **S1** Given weaknesses, then their order is the distance times the win rate points of the measure, of which at most 15 count, because a loser also dies more and farms less.
  - **S2** Given the first one, then it is large, with my number, theirs, its worth, the number of games and how it changed; the others are smaller.
  - **S3** Given no weakness, then the box says "Nothing stands out", names the lowest measure and says that it is within luck; the lowest is the one furthest behind for its usual spread, without solo kills and kill participation, so that it is the same one as in the box in words (STAT-046.S15).
  - **S4** Given fewer than 20 games in the role, then it says how many are missing, and offers all stored games and another role, each only if it has 20 games or more there.
- **Depends on:** STAT-040

### STAT-046 Strengths in words
- **Status:** approved · **Priority:** MVP · **Since:** CR-0102
- **Requirement:** THE SYSTEM SHALL say on SCR-strengths in sentences what the games in the role clearly show, what to improve before what goes well, each with its numbers and with a tip.
- **Rationale:** The boss, 2027-01-02: "ideally it had a section with actual statements, in text … get some insights and actual tips", and then: "I like actually more weaknesses than strength, idea is to see something to be improved". A sentence weighs more than a row in a table, so its rule is stricter. Tested on about 4,000 matches: of the weaknesses from 30 games on 94% were there again in the other games of the same player and 4% were the other way round, of those that are only probable 89% and 7%, but these are only 28 cases of 4 people (`notes/2027-01-02-strengths-in-words.md`).
- **Scenarios:**
  - **S1** Given 30 games or more with a measure that is a strength or a weakness in the table, when its distance is also at least three times as large as its own uncertainty, then it can be a sentence; given fewer than 30 games in the role, then the box says from how many on and how many there are.
  - **S2** Given more than that, then there are up to four weaknesses and beside them at most one strength; given no weakness, then up to five strengths; of each the strongest of every group first, by distance times win rate points, and fewer deaths after all other strengths, because nearly everybody has them.
  - **S3** Given low kill participation, few own solo kills or many wards placed, then there is no sentence, because too many of them were the other way round in the other games; the table shows them.
  - **S4** Given top, mid or bot, 40 games or more and a lane opponent who gets clearly more solo kills than the player, then a weakness says so with both numbers; being ahead there is no sentence. Given deaths before 15:00 are known in 40 games or more, then it adds how often both were solo killed until then and in which minutes most.
  - **S5** Given control wards, wards cleared, kill participation or CS at 10 that are on the same side in won games alone and in lost games alone, then the sentence adds "In won and lost games alike".
  - **S6** Given a measure that is clear on some champions and gone on others (STAT-043), then the sentence names both.
  - **S7** Given clearly more control wards in the last 30 games than in those before, then the sentence adds both numbers.
  - **S8** Given top, mid or bot, 40 games or more and clearly more or fewer solo kills of both lane opponents together than usual in the role, then a last sentence calls the lanes volatile or quiet, neither good nor bad.
  - **S9** Given a sentence, then a tip stands beside it, for jungle and support a fitting one, and the box says that the tips are advice and not measured.
  - **S10** Given a sentence is activated, then its row in the table is shown as from "Work on this first".
  - **S11** Given a player of the own team, then the sentences speak of the player, with the tips; given an enemy player, then without tips.
  - **S12** Given 30 games or more and nothing that is clear enough, not even a lowest point, then the box says so.
  - **S13** Given 40 games or more and CS at 10, CS after 10, objectives or one of the four measures of vision that is a weakness in the table with a distance of 2.5 to 3 times its uncertainty, then its sentence begins with "Probably:" and stands after those that are clear; given any other measure, or a strength, then there is no such sentence, because too few of them held.
  - **S14** Given the objectives are a weakness, then the sentence is "Your team takes objectives without you", with the share of both players and a tip for mid, bot or support, and never says which kind is missed; given the two shares say the opposite of the verdict, then there is no sentence.
  - **S15** Given 30 games or more and no weakness, clear or probable, then the first line names the lowest point, never as a weakness: the measure furthest behind for its usual spread of those that can be a weakness here, and first of those that are one in the table. It says "not clearly behind", or of one that is a weakness in the table "behind, but not for sure"; given even the lowest is a strength, then there is none.
  - **S16** Given vision and deaths are both weaknesses, then they are two sentences, and none says that one comes from the other.
- **Depends on:** STAT-040, STAT-041, STAT-043, STAT-044, STAT-047

## REMOVED

None.
