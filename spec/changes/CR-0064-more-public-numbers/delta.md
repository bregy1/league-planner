# Delta of CR-0064

## ADDED

### CNTR-018 The whole lane on the blind pick page
- **Status:** approved · **Priority:** MVP · **Since:** CR-0064
- **Requirement:** WHEN "In general" is opened on SCR-blind, THE SYSTEM SHALL load the public numbers of the 15 most played champions of the lane that are not there yet.
- **Rationale:** Without them most rows say "not loaded".
- **Scenarios:**
  - **S1** Given numbers of 5 of the 15 are there, then only the other 10 are asked for, by the rules of CNTR-002, the most played first, and the page says "6 of 15 loaded" and fills in each row when it comes.
  - **S2** Given another lane is chosen or the page is left, then what was not asked for yet is not asked for any more.
  - **S3** Given a champion beyond the 15 without numbers, then its row says "not loaded", and a click on it loads this one.
  - **S4** Given no connection, then the page says so and shows what is there.
- **Depends on:** CNTR-001, CNTR-002, CNTR-017

### SYN-014 Pairs of the next enemy
- **Status:** approved · **Priority:** MVP · **Since:** CR-0064
- **Requirement:** WHILE a match against an enemy team lies ahead, THE SYSTEM SHALL load the pair numbers of the three most played champions of each of its five players in their roles.
- **Rationale:** Synergies count for the picks of the enemy too (SYN-010), and their champions were not asked for.
- **Scenarios:**
  - **S1** Given a match in the next 14 days, then these at most 15 champions are asked for after the own ones, once per patch.
  - **S2** Given two matches ahead, then the enemy of the next one comes first.
  - **S3** Given the enemy changes, then the new champions follow, and what is stored stays.
- **Depends on:** SYN-003

## MODIFIED

None.

## REMOVED

None.
