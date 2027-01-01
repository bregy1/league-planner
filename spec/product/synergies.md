# Synergies (`SYN`)

Which champions go together, what answers them, what does our team lack, and who is strong this patch?

- **Journeys:** J-09 · **Screens:** SCR-synergies, SCR-match, SCR-labels · **NFRs:** NFR-PERF-001, NFR-OFFL-001, NFR-ACC-001, NFR-INTL-001 · **Mockup:** `../design/mockups/synergies.html` · **Notes:** `../../notes/2026-12-31-synergies-tested.md`

**Pair:** two champions in two roles of one team. **Labels:** as in SCOUT-038. **Together:** points of win rate a pair wins more than both champions win anyway. All of it is small: real pairs lie about 1 point apart, so nothing here outweighs who plays what (ADR-0009, ADR-0010). **Strong and OP:** the two best ratings OP.GG gives a champion in a role in ranked games of that patch, not a judgement of the app and not from professional games (SYN-013, A-292).

## How a pair is worked out

1. **Seen:** win rate of the pair minus what both champions win anyway.
2. **Average of the labels:** the mean of all pairs with the same two labels, itself pulled to 0. Only labels that say what a champion does in a fight count here: starts fights, front line, protects, long range, pick, dive, late. Broad ones such as "Ranged" or "AP" would pull every pair towards the same number. With several of them it is the mean over every two.
3. **Together** = average of the labels + weight × (seen − average of the labels), weight = games ÷ (games + 2,000).
4. **How sure:** the chance that the direction is right. From 90% on "solid", from 75% on "leaning", below "could be luck". With fewer than 500 own games it is "few games" instead, never solid or leaning (A-281); the order stays.

## Requirements

### SYN-001 A section of its own
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** THE SYSTEM SHALL offer the page SCR-synergies in the area Team, beside Teams and Matches, with champion pairs, answers to a pair, label rules and our players.
- **Rationale:** The boss, 2026-12-31: "I want a whole 'synergies' section, one like 'teams' or 'matches'".
- **Scenarios:**
  - **S1** Given the area Team, then "Synergies" stands in the sidebar below Face-off, and SCR-facts has no part about synergies.
  - **S2** Given a part of the page was open, when the player comes back to it, then it is open again with the same choices.
  - **S3** Given no own team, then pairs, answers and rules work, and "Our players" says what is missing.
  - **S4** Given a list is empty, then it says why: with "What we can play" and no own team, that the team is missing; with an account or a team entered and nothing of ours loaded yet, that there is nothing to go by yet, not to add one.

### SYN-002 Champion pairs
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** THE SYSTEM SHALL list for two chosen roles the ten pairs that go best together, worked out as described above, and ten more on each click.
- **Rationale:** The boss, 2026-12-31: "using high threshold means list gets super small, and vice versa it shows too much … I guess a minimum amount of shown pairs". A test with invented pairs: this order is wrong in 1 of 100 rows, the highest win rate in 40.
- **Scenarios:**
  - **S1** Given ten pairs or more with public numbers, then ten rows are there, however few games they have; no pair is hidden for its games.
  - **S2** Given a pair with 60% in 40 games and one with 53% in 8,000, both expected at 50% and with labels that average 0, then the second one stands first.
  - **S3** Given a row, then it shows both champions, those of their labels that count for the average, the points together, the number of games and how sure it is, in words and not only in colour; with fewer than 500 own games that word is "few games".
  - **S4** Given a champion is chosen, then only pairs with it are listed; given "What we can play", then only pairs of champions two of our players know in these roles; given "Worst", then the order is turned round.
  - **S5** Given the pairs lie no further apart than luck alone would make them, then the page says so above the list.
  - **S6** Given a pair is chosen, then the page shows the steps of its number, what answers it, and who of us can play it.
  - **S7** Given a list of pairs, then one line above it says that the public numbers hold only the ten most played partners of each champion we play.
  - **S8** Given the column "Together", then a hint says what the number is; the sentence about luck says that it is about all pairs of these roles.

### SYN-003 Public numbers of pairs
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** THE SYSTEM SHALL load the public numbers of pairs for the champions of our pool and our team from OP.GG in the background, one request after the other, once for each patch and once more while its numbers are thin.
- **Rationale:** ADR-0003 has the source already; its interface offers them. One answer holds the ten most played partners of a champion in one other role (checked 2026-12-31), so a champion takes four requests. ADR-0003 allows only the champions of our pool and our team; for those of the enemy the boss has to decide.
- **Scenarios:**
  - **S1** Given the champions of our players and of our pool, then those with the most games come first; no champion is asked for that none of us plays, and of each player at most the eight, of the pool of the ticked accounts at most the fifteen with the most games.
  - **S2** Given the loading is not done, then the page works with what is there and says how many champions are still to come. Given a pair was in the answer for one of its champions only, then it counts all the same.
  - **S3** Given no connection, then the numbers of the last load are used, with their patch.
  - **S4** Given the source refuses, then the page says so, and labels and rules work without it.
  - **S5** Given an answer just after a patch with less than half of the games of the stored one, then the stored one stays, with its patch, and the question is asked again three days later at the earliest, as for the counters.
  - **S6** Given the numbers of a champion are older than 30 days and there are numbers of a newer patch, then they are left out of every list. With nothing newer they stay (S3). The line about the patch names the range when the shown numbers are of more than one.
  - **S7** Given a pair was asked about less than a day ago, then it is not asked about again, also when the patch changes its name.
- **Depends on:** CNTR-003

### SYN-004 Answers to a pair
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** WHEN the player chooses a pair of theirs, THE SYSTEM SHALL list ten pairs for us against it, by half of the sum of the four single matchups plus the points together.
- **Rationale:** The boss, 2026-12-31: "countering pairs could be a thing, right?" Nobody publishes pair against pair. In 3,842 stored matches about half of what added-up matchups promise arrived (+4.7 of 10, 0.9 to 8.5).
- **Scenarios:**
  - **S1** Given matchups of +2, +2, +1 and −1 and a pair with +1 together, then the row says +3.0 and shows every part.
  - **S2** Given a matchup without public numbers, then it counts 0 and the row says that it is missing.
  - **S3** Given a label rule that the pair meets, then the row names the rule; it changes neither the points nor the order.
  - **S4** Given "What we can play", then only pairs of known champions of two of our players are listed.
  - **S5** Given a pair of ours with fewer than three of its four matchups known, then it stands below those with three or more, and it says "2 of 4 matchups known" in the list and beside a chosen pair.
  - **S6** Given "What we can play", then the answers beside a chosen pair follow it too.
  - **S7** Given the answers, then they say that how strong the champions are in general is not in the sum, and name the sources of the matchups with their links.

### SYN-005 Labels that answer labels
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** THE SYSTEM SHALL let the player add, change and remove rules of the form "they have one or two labels, we want one or two labels".
- **Rationale:** The boss, 2026-12-31: "labels counter labels … or one label needs 2 labels to be countered".
- **Scenarios:**
  - **S1** Given the first start, then two rules are there on which the guides agree: against long range somebody who starts fights, against somebody who starts fights somebody who protects.
  - **S2** Given a rule, then it says where it comes from, "guides agree" or "your rule", and what the stored matches say about it, if they were ever checked.
  - **S3** Given a rule with two labels on one side, then it is met only when both are there, in one champion or in two.
  - **S4** Given a rule is removed, then it plays no part anywhere, and the ones that came with the app can be brought back.
  - **S5** Given the app is closed and opened again, then the rules are still there.

### SYN-006 Labels that go together
- **Status:** draft · **Priority:** Later · **Since:** —
- **Requirement:** THE SYSTEM SHALL show for two roles the average points together of every two labels, with the number of pairs behind them.
- **Rationale:** It fills in for a pair with few games, so it must be visible.
- **Scenarios:**
  - **S1** Given a label is changed on SCR-labels, then the averages and all pairs follow.
  - **S2** Given two labels with fewer than three pairs, then the average is 0 and the row says so.
- **Depends on:** SCOUT-039

### SYN-007 What a team should have
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** THE SYSTEM SHALL check a team of champions for strong crowd control, somebody who starts fights, a front line, long range and mixed damage, and say what is missing.
- **Rationale:** The boss, 2026-12-31: "every team should have cc, if laners don't have cc, the jungler should have".
- **Scenarios:**
  - **S1** Given four picks without strong crowd control and an open support, then the page says that the support can still bring it.
  - **S2** Given four or five champions with the same kind of damage, then the page says so.
  - **S3** Given a check is switched off on SCR-synergies, then it is not made anywhere.
  - **S4** Given a check, then it stands without points, because no effect was found in the stored matches; the page says that too.
  - **S5** Given a picked champion whose labels are not known, such as a new one, then the page does not say that something is missing which this champion could bring.

### SYN-008 Our players together
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** THE SYSTEM SHALL show for every two players of the own team their ranked games together with the win rate, for solo and flex together or one of them, beside what both win anyway.
- **Rationale:** The boss, 2026-12-31: "Player 1 and player 2 play together. They play 50 games and have 75% win rate on a duo. Show that."
- **Scenarios:**
  - **S1** Given a pair with 81 games and 68%, then it shows both queues, what each player wins alone, and the range in which the true value probably lies.
  - **S2** Given each of the two has at least 10 games without the other: when the lower end of this range is above what both win anyway, the pair "stands out"; when the upper end is below it, it is "below what both win anyway"; else it could be luck. With fewer games of either there is nothing to compare with, and no "both win X% anyway".
  - **S3** Given several accounts of one player, then the games of all of them count, and a game counts once.
  - **S4** Given two players with fewer than 10 games together, then the field shows the games without a colour.
  - **S5** Given games of three or more of us, then they are listed on their own.
  - **S6** Given this page, then no advice follows from it: pairs above average were not better afterwards (7.8 points worse, ± 9.9).
  - **S7** Given this page, then it says that it counts this season, and while match histories are still loading it says so.

### SYN-009 What we can bring together
- **Status:** draft · **Priority:** Later · **Since:** —
- **Requirement:** THE SYSTEM SHALL show for each label which of our players has known champions with it, and mark a label that only one of us or nobody can bring.
- **Rationale:** A gap that shows before the match day can be closed by practice.
- **Scenarios:**
  - **S1** Given a player with three known champions that start fights, then their field shows three.
  - **S2** Given one player only who can protect, then the row is marked, in words too.

### SYN-010 Synergies in our picks
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** WHILE a role of ours is open in a draft, THE SYSTEM SHALL add the points together with our picks to the advice of DRAFT-012, each part at most 1 point, and prefer among champions within 2 points, while none is clear enough to be named, the one that fills a gap or meets a label rule.
- **Rationale:** The boss, 2026-12-31: "if we picked almost no cc in our team, our 5th pick is also recommended to be 'leona support' since it has tons of cc we lack".
- **Scenarios:**
  - **S1** Given Leona is 1 point behind Lulu, Lulu is not clear enough to be named (S5), and we have no strong crowd control yet, then Leona stands first with the reason "no strong crowd control yet".
  - **S2** Given Leona is 3 points behind, then the order stays, and the gap is a remark.
  - **S3** Given a reason from a rule, then it says "your rule" or "guides agree", never that it was measured.
  - **S4** Given two of our picks, then the row shows the points with each of them.
  - **S5** Given a champion, then it is only named as the pick when it is ahead by 2.5 points with the points of the synergies and without them; synergies alone never make a recommendation (DRAFT-013). A champion that stands first for a gap or a rule is not named for that, however far it is ahead of what the player plays otherwise.
  - **S6** Given nothing is loaded about a pair, then the average of the two champions' labels counts, and the part says "by labels"; without that either, the pair counts 0 and nothing is said.
  - **S7** Given Lulu is clear enough to be named, then she stays first and is named, however many gaps or rules another champion would fill; one that would fill a gap she does not is a remark: "Leona is about as good and would bring strong crowd control", or how far behind it is.
  - **S8** Given no champion is named, then only champions less than 2.5 points behind the highest one are called close, whichever of them stands first.
- **Depends on:** DRAFT-012, DRAFT-013, SYN-002, SYN-005, SYN-007

### SYN-011 What would fit for them
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** THE SYSTEM SHALL say for the champions they probably take next how well each goes with their picks and against ours, and mark the best one.
- **Rationale:** The boss, 2026-12-31: "also for enemies, for synergies they might pick".
- **Scenarios:**
  - **S1** Given their open support plays Nami and Leona, then each row has its chance, its points with their picks and its points into ours, and the highest sum has the mark "best for them".
  - **S2** Given this mark, then the chance does not change: it follows what the player plays (DRAFT-015), until a test shows that what fits is picked more often.
  - **S3** Given nothing is loaded about one of their pairs, then SYN-010.S6 holds for them as well.
  - **S4** Given they have not picked yet, or no row is ahead of the others by a whole point, or nothing at all is known about one of the rows, then no row has the mark.
- **Depends on:** DRAFT-015, SYN-002

## Out of scope

- Advice from the win rate of two people together: no effect found.
- Enchanters against poke and the other sides of the triangle as a rule of the app: the guides disagree, and the stored matches do not show them. The team can add them as "your rule".
- Working out by itself which labels answer which: it would take 19,000 to 275,000 matches.
