# Delta of CR-0105

## MODIFIED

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
  - **S9** Given the choice between "All champions" and "What we can play", then it stands first, apart from the filters, as one filled switch that looks like none of them.

### SYN-012 Strong this patch
- **Status:** approved · **Priority:** MVP · **Since:** CR-0061
- **Requirement:** THE SYSTEM SHALL list on SCR-synergies, in the part "Strong this patch", the strongest champions of each role and the strongest pairs of two chosen roles in the current patch.
- **Rationale:** The boss, 2026-12-31: "an 'OP or strong' section". 2027-01-02: "ideally they would also have the rating 'S' or 'A' or 'S+'".
- **Scenarios:**
  - **S1** Given the numbers of the patch, then each of the five roles has its champions with an A or better, the best first, at least five for each role, with win rate, pick rate and ban rate; the source is named with a link.
  - **S2** Given a champion was rated better or worse in the patch before, then an arrow says so.
  - **S3** Given a pair of roles (at first Bot and Support), then the ten strongest pairs stand there with win rate, games and how much better the two are together than each alone, few games counting little as in SYN-003.
  - **S4** Given a champion or a pair that one of our team plays, then it is marked with the name, and its whole row stands out among the others; a tick shows only these, and then nothing has to stand out.
  - **S5** Given a champion is clicked, then its page for counters opens for this role.
  - **S6** Given the pairs were never loaded for this patch, then the 15 most played champions of the first role are asked for when the part is opened, with progress; the champions are there at once.
  - **S7** Given fewer games than are needed for a verdict, as in the first days of a patch, then the page says so and shows the last patch until then.
  - **S8** Given a champion in these lists, then its rating by OP.GG stands before it as a letter: S+ for the best, then S, A, B, C and D for the weakest; the page says which end is which.
- **Depends on:** SYN-003, CNTR-001
