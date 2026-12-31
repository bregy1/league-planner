# Delta CR-0027

## ADDED

None.

## MODIFIED

### POOL-002 Estimate
- **Status:** approved · **Priority:** MVP · **Since:** CR-0007
- **Requirement:** THE SYSTEM SHALL calculate for each champion the win rate to expect as `(w + 200 × p) / (n + 200)`, where `w` and `n` are wins and games weighted by age (half after 90 days), and `p` is the player's average, weighted the same way, plus the general strength of the champion in its main role (CNTR), less `5 × 0.5^(g / 5)` points for `g` games ever played with the champion.
- **Rationale:** ADR-0005, ADR-0010. Few games say little, so they are pulled towards the average. A champion that is strong for everybody starts higher.
- **Scenarios:**
  - **S1** Given an average of 52.0% and 7 wins in 10 games of today, then the estimate is 51.7% and the likely range (A-39) 47.3% to 56.1%.
  - **S2** Given a win of today and a loss 90 days ago, then they count as 1 win in 1.5 games.
  - **S3** Given an average of 52.0% and no game with a champion, then the estimate is 47.0%.
  - **S4** Given a row, then the range is drawn as a bar with the estimate as a point and the average as a dashed line, and a tooltip names the numbers.
  - **S5** Given an average of 52.0% and a champion that wins 51.2% for everybody in its main role and was never played, then the estimate is 48.2%.
  - **S6** Given no public number was loaded, then the general strength counts as 0.
- **Depends on:** STAT-002

### SCOUT-014 What a ban takes away
- **Status:** approved · **Priority:** MVP · **Since:** CR-0011
- **Requirement:** THE SYSTEM SHALL calculate for each champion of an enemy the ban value as share × (their estimate − our best answer, minus the same over their other champions weighted by games), as ADR-0007 describes, with a one-trick losing up to 3 points on other champions (ADR-0010).
- **Rationale:** Counting games alone would put a champion at the top that we answer well (ADR-0007).
- **Scenarios:**
  - **S1** Given the teams of the mockup, then Fiora has +5 with the parts +5.2 (better on it) and +1.2 (harder for us) and a range from −1 to +11, and Pyke +3 with a range from −4 to +10.
  - **S2** Given a player with a single champion, then the others count as one the player would have to learn.
  - **S3** Given no champion of ours with 10 games or more in the role, then the average of our player is the answer.
  - **S4** Given neither public numbers nor own games for a pair, then only the general strength of the enemy champion counts (0 when that is unknown too), and the page says that nothing is known about the pair.
  - **S5** Given a champion with fewer than 10 games, then it gets no value and is called "too few games".

### SCOUT-016 Details of an enemy champion
- **Status:** approved · **Priority:** MVP · **Since:** CR-0011
- **Requirement:** WHEN the player chooses a champion of an enemy, THE SYSTEM SHALL show the parts of its ban value, the answers of our player in this role with their parts, and the record of the enemy on it.
- **Rationale:** The boss, 2026-12-28: "also possible counters".
- **Scenarios:**
  - **S1** Given Aatrox with an estimate of 51.6 and a matchup of +3.5, then the total is 55.1, and it stands first as "best"; answers less than 2 points behind say "tie".
  - **S2** Given an answer with fewer than 10 games, then it stands after the others and says "few games".
  - **S3** Given the record, then games, win rate, games in the last 14 days, last played and mastery are shown, and the accounts of the player with their ranks.
  - **S4** Given the question how to counter a champion before one was chosen, or asked again after the chosen one is gone, then it is about the most valuable ban.

### DRAFT-008 Facts to read
- **Status:** approved · **Priority:** MVP · **Since:** CR-0014
- **Requirement:** THE SYSTEM SHALL list on SCR-facts, in the part "Facts", what stands out about the chosen teams under the question of the draft it helps with, the most useful first, each with what it means; players are written with their role, such as "Granitkopf (Top)".
- **Rationale:** The boss, 2026-12-28: "a general fact list i can just read through"; "use also the assumed role".
- **Scenarios:**
  - **S1** Given the facts of the table below, then exactly those that hold are listed. Of the players with one champion, those whose champion is worth a ban come first, then the higher share.
  - **S2** Given a role set by hand, then this one is written; else the one the app has found (SCOUT-011).
  - **S3** Given a click on a fact, then the details of the player it is about open with its champion (SCOUT-023), also those of a substitute. Of two players it is the one who plays the champion that is named. "Both teams play it" is about nobody alone and leads nowhere.
  - **S4** Given no games of the enemy yet, no own team, or nothing that stands out, then the page says which of these it is.
  - **S5** Given a draft with bans and picks, then the facts do not change: they are about the match, not about one game.
  - **S7** Given a fact, then its colour and a word for screen readers say whether it is about them, about us or about both, and it claims no more than its numbers: "probably worth a ban" is not "worth a ban" (SCOUT-015).
  - **S8** Given the questions "What do we ban or take first?", "Where are they weak?", "What do we have to watch out for?" and "What can surprise us?", then every fact stands under the one named in the table, at most five each, and a question without a fact is left out. Of two enemy teams both get their turn.
  - **S9** Given only the own team, then the questions are "What can we count on?" and "What should we practise?".

"Count on" and "practise" are the questions of S9. With two teams the practised pair stands under "Pairs that work" (SCOUT-030).

The games of a player are **complete** when Riot was asked for all accounts of the player and none is to come.

| Fact | About | Question | Holds when |
|---|---|---|---|
| Plays one champion | them | ban | half of the games in the role or more, with 30 games or more |
| Has just started a champion | them | surprise | new as in SCOUT-012, and 20 games or more in the role before the last 14 days |
| Hardly known | them | surprise | complete, and fewer than 30 games in this season and the last one; also a substitute |
| Plays another role | them | surprise | complete, 30 games or more in all, fewer than 30 in the role, and more in another one |
| We have no good answer | both | ban | 30% of the games or more on a champion against which all our known champions are 2 points or more behind; each such champion |
| Two play together | them | watch | 10 games or more on one side in the last 30 days; the two pairs with the most |
| We depend on a champion | us | practise, and watch | first in DRAFT-006, with 35% of the games or more |
| Our practised pair | us | count on | 10 games or more with one pair of champions, 55% won or more; the one with the highest (won + 10) / (games + 20) |
| Wins much with a champion | them | ban | 20 games or more, under half of the games, and `(w + 100 × p) / (n + 100)` is 5 points or more above the average `p` of the player; the most played one. The fact names the average too |
| Has not played | them | weak | complete, no ranked game for 21 days or more, and Riot was asked within the last 24 hours |
| Plays many champions | them | watch | 6 known champions or more, none over 30% |
| Lost or won most of the last 10 | them | lost: weak, won: watch | 8 or more of them, all in the last 14 days |
| Our safe champion | us | take first, and count on | good (+2 or more) against 3 or more and at least half of what the opponent plays, and above 0 in DRAFT-004; the best of each role |
| Both teams play it | both | take first | known on both sides |
| The substitute | them | surprise | 20 games or more in the role |
| Early or late | them | watch | 20 games or more under and over 25 minutes, and win rates further apart than twice the standard error |

### DRAFT-013 No advice instead of bad advice
- **Status:** approved · **Priority:** MVP · **Since:** CR-0015
- **Requirement:** IF the best known champion of a role is not ahead of the player's others by 2.5 points or more, THEN THE SYSTEM SHALL say that it is too close to call and name the closest ones without a number.
- **Rationale:** The boss: "we prefer no recommendation instead of a bad one"; 2026-12-31: name one champion "only when clear" (ADR-0010).
- **Scenarios:**
  - **S1** Given a champion with 8 games and 40,000 mastery points that would be far ahead, then it is not advised.
  - **S2** Given only one known champion is left, then the row says that.
  - **S3** Given no games, or no public numbers for the lane of the advised champion, then the row says what is missing.
  - **S4** Given a known champion that is further ahead of its others than the best one, because it is played much more, then it is not advised in its place.

### DRAFT-015 What they probably take
- **Status:** approved · **Priority:** MVP · **Since:** CR-0015
- **Requirement:** THE SYSTEM SHALL show for each open role of theirs the most likely champions that are left, with their chance.
- **Rationale:** Most of the draft is played against champions that are not picked yet. The boss, 2026-12-29: "2% or 3% chances suck. Only display 10% or up … or show the most played".
- **Scenarios:**
  - **S1** Given Jax is gone, then the chances of the player's other champions rise, and all together with "something else" are 100%.
  - **S2** Given it is their turn to ban, then the page shows which of our champions we would miss most, each with the next best one of the same player.
  - **S3** Given champions with a chance under 10%, then they are not named, here and in the reasons of a pick; when none reaches it, the three most played ones stand there with their games and without a chance.
  - **S4** Given chances, then the most played champion that is left says "most played" with its games; with a chance under 10% it stands behind the others.

## REMOVED

None.
