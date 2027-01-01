# Delta of CR-0082

## MODIFIED

### SYN-012 Strong this patch
- **Status:** approved · **Priority:** MVP · **Since:** CR-0061
- **Requirement:** THE SYSTEM SHALL list on SCR-synergies, in the part "Strong this patch", the strongest champions of each role and the strongest pairs of two chosen roles in the current patch.
- **Rationale:** The boss, 2026-12-31: "an 'OP or strong' section".
- **Scenarios:**
  - **S1** Given the numbers of the patch, then each of the five roles has its champions rated "OP" or "strong" by OP.GG, the best first, at least five for each role, with win rate, pick rate and ban rate; the source is named with a link.
  - **S2** Given a champion was rated better or worse in the patch before, then an arrow says so.
  - **S3** Given a pair of roles (at first Bot and Support), then the ten strongest pairs stand there with win rate, games and how much better the two are together than each alone, few games counting little as in SYN-003.
  - **S4** Given a champion or a pair that one of our team plays, then it is marked with the name, and its whole row stands out among the others; a tick shows only these, and then nothing has to stand out.
  - **S5** Given a champion is clicked, then its page for counters opens for this role.
  - **S6** Given the pairs were never loaded for this patch, then the 15 most played champions of the first role are asked for when the part is opened, with progress; the champions are there at once.
  - **S7** Given fewer games than are needed for a verdict, as in the first days of a patch, then the page says so and shows the last patch until then.
- **Depends on:** SYN-003, CNTR-001
