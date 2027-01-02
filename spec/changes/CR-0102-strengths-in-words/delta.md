# Delta of CR-0102

## ADDED

### STAT-046 Strengths in words
- **Status:** approved · **Priority:** MVP · **Since:** CR-0102
- **Requirement:** THE SYSTEM SHALL say on SCR-strengths in sentences what the games in the role clearly show, each with its numbers and with a tip.
- **Rationale:** The boss, 2027-01-02: "ideally it had a section with actual statements, in text … get some insights and actual tips". A sentence weighs more than a row in a table, so its rule is stricter. Tested on about 4,000 matches: 96% of 70 weaknesses and 97% of 234 strengths were there again in the other games of the same player, 3% and 1% were the other way round (`notes/2027-01-02-strengths-in-words.md`).
- **Scenarios:**
  - **S1** Given 40 games or more with a measure that is a strength or a weakness in the table, when its distance is also at least three times as large as its own uncertainty, then it can be a sentence; given fewer than 40 games in the role, then the box says from how many on and how many there are.
  - **S2** Given more than that, then there are at most five sentences: up to three weaknesses, then strengths; of each the strongest of every group first, by distance times win rate points, and fewer deaths after all other strengths, because nearly everybody has them.
  - **S3** Given low kill participation or few own solo kills, then there is no sentence, because too many of them were the other way round in the other games; the table shows them.
  - **S4** Given top, mid or bot and a lane opponent who gets clearly more solo kills than the player, then a weakness says so with both numbers; being ahead there is no sentence. Given deaths before 15:00 are known in 40 games or more, then it adds how often both were solo killed until then and in which minutes most.
  - **S5** Given control wards, wards cleared, kill participation or CS at 10 that are on the same side in won games alone and in lost games alone, then the sentence adds "In won and lost games alike".
  - **S6** Given a measure that is clear on some champions and gone on others (STAT-043), then the sentence names both.
  - **S7** Given clearly more control wards in the last 30 games than in those before, then the sentence adds both numbers.
  - **S8** Given top, mid or bot and clearly more or fewer solo kills of both lane opponents together than usual in the role, then a last sentence calls the lanes volatile or quiet, neither good nor bad.
  - **S9** Given a sentence, then a tip stands beside it, for jungle and support a fitting one, and the box says that the tips are advice and not measured.
  - **S10** Given a sentence is activated, then its row in the table is shown as from "Work on this first".
  - **S11** Given a player of the own team, then the sentences speak of the player, with the tips; given an enemy player, then without tips.
  - **S12** Given 40 games or more and nothing that is clear enough, then the box says so.
- **Depends on:** STAT-040, STAT-041, STAT-043, STAT-044
