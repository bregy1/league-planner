# Delta of CR-0078

## ADDED

### POOL-013 Find one of my champions
- **Status:** approved · **Priority:** MVP · **Since:** CR-0078
- **Requirement:** WHILE a text stands in the field "Filter" (`pool.mine.filter`) of "My champions", THE SYSTEM SHALL list only the champions whose name contains it.
- **Rationale:** The boss, 2027-01-01: "The 'my champions' list has to be filterable by champion, subtle but possible. It is still a lot of champs and I need to do active edits. But no complicated search."
- **Scenarios:**
  - **S1** Given "kai" or "KAI S", then Kai'Sa is listed: upper case, spaces and other signs do not count. The groups, the order and the choice of a role stay.
  - **S2** Given a parked champion has the text in its name, then it is listed at once, without "Show"; without a text the group is closed again as before.
  - **S3** Given the text, when rating or status of a listed champion is changed, then the text stays and the change is stored as always.
  - **S4** Given no champion has the text in its name, then a sentence says so, and the field stays.
  - **S5** Given Escape in the field, or the cross in it, then it is empty and all champions are listed.
  - **S6** Given the text, when a champion is opened and "Back" is chosen, then the text is still there.
- **Depends on:** POOL-001, POOL-004, POOL-005
