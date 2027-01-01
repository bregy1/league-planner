# Delta of CR-0062

## ADDED

### POOL-012 Bad at it
- **Status:** approved · **Priority:** MVP · **Since:** CR-0062
- **Requirement:** WHEN the player gives a champion the status "Bad at it", THE SYSTEM SHALL keep it in the pool with this label and never recommend it to the player.
- **Rationale:** The boss, 2026-12-31: "I just suck at it."
- **Scenarios:**
  - **S1** Given the choice in the row of a champion, then "Bad at it" stands beside Main, Playing, Learning and Parked; the champion then stands in a group of its own, after Playing.
  - **S2** Given such a champion on SCR-counter, then it stands below all others with the label, and is none of the three at the top, whatever its number says.
  - **S3** Given such a champion on SCR-blind, then it is never the named one nor one of the two behind it, and stands at the end of the list with the label.
  - **S4** Given such a champion, then it is none to rely on (POOL-003), and it is no idea for the learning plan.
  - **S5** Given the status is taken back, then everything is as before.
  - **S6** Given SCR-facts and SCR-synergies, then no remark names such a champion as mine to pick, to blind pick, to answer with or to bring in a pair; in lists of all champions of the team it stays, with the label.
  - **S7** Given a list of what we would bring on SCR-facts or SCR-synergies, or the lane on SCR-facts, has nothing to show only because of such a champion, then the sentence in its place says so, and not that nobody plays or knows one.
- **Depends on:** POOL-004, CNTR-005, CNTR-017

### DRAFT-022 Never named against my will
- **Status:** approved · **Priority:** MVP · **Since:** CR-0062
- **Requirement:** THE SYSTEM SHALL never name a champion in the draft for the player of the app that this player has set to "Parked" or "Bad at it".
- **Rationale:** The boss agreed on 2026-12-31. Before that the app named a champion with five games that was the strongest of the patch.
- **Scenarios:**
  - **S1** Given such a champion has the highest value for my role, then the next one is named by the same rules as if it did not exist, and it stands at the end of the list with its label.
  - **S2** Given the app itself has parked a champion, because it was played little lately, then nothing changes for it.
  - **S3** Given another player of the team, then the marks of my pool count nothing for them.
  - **S4** Given such a champion is picked all the same, then every number of the draft counts it as before.
- **Depends on:** DRAFT-012, POOL-012

## MODIFIED

None.

## REMOVED

None.
