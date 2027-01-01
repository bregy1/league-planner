# Delta of CR-0077

S7 and S8 of POOL-007 are dropped; for the other dialog they live on as POOL-011.S10 and S11.

## MODIFIED

### POOL-007 Learning plan
- **Status:** approved · **Priority:** MVP · **Since:** CR-0007
- **Requirement:** THE SYSTEM SHALL keep a list of champions to learn, each with a goal from 1 to 200 games and a note of up to 200 characters, and show the games, the record and the last 10 results since the champion was added.
- **Rationale:** J-03 steps 4 and 5.
- **Scenarios:**
  - **S1** Given the dialog "Add to plan", then it asks for the champion with one search field and for no role; when a name is typed, then matching champions of the game can be chosen, also ones never played; a champion already in the plan cannot be added twice.
  - **S2** Given a goal of 20 games and 9 games since it was added, 4 of them won, then "9 of 20" and "4–5" are shown; earlier games do not count.
  - **S3** Given the goal is reached, then the row says so and offers to take the champion into the pool.
  - **S4** Given a champion in the plan, then goal and note can be changed and it can be removed; its games are never touched.
  - **S5** Given a goal of 0 or 201, or a longer note, then it is not saved and the field says what is allowed.
  - **S6** Given an empty plan, then a sentence says what it is for.

### POOL-011 Add a champion by hand
- **Status:** approved · **Priority:** MVP · **Since:** CR-0043
- **Requirement:** WHEN the player adds a champion on SCR-pool, THE SYSTEM SHALL put it into Main or Playing as chosen, also when there is no game with it.
- **Rationale:** The boss, 2026-12-31: "I am missing a feature to just add a champ as 'main' or playing, if I really want to. Just in case I haven't played games on it or whatever."
- **Scenarios:**
  - **S1** Given the dialog "Add champion" of the pool, when a champion, a role and "Main" are chosen, then it stands in Main with this role, also after a restart. The role offered first is the one it is played in most: by the player, else by everybody.
  - **S2** Given a champion without a stored game of the ticked accounts, then its row says "no games" and shows "–" for win rate, estimate, difference, range and last played; mastery and own rating are there.
  - **S3** Given such a champion, then it is an answer on SCR-counter in its role, and it is none to rely on (POOL-003).
  - **S4** Given a champion that is in the pool already, also a parked one, when it is added, then only its status and role change.
  - **S5** Given a champion of the learning plan, when it is chosen in the dialog, then a line says that goal and note go when it is added.
  - **S6** Given fewer than 5 games with an added champion, then its role is the chosen one; from 5 games on it is the one played most.
  - **S7** Given an added champion without a game, when "Remove" is chosen in its row, then it is gone from the pool. With games the choice says "Automatic", as before.
  - **S8** Given mastery is stored, then the dialog offers up to six champions with the most points that are neither Main, Playing nor in the learning plan; one click chooses one.
  - **S9** Given it cannot be stored, then the dialog stays open and says so.
  - **S10** Given the dialog, when a role is chosen above the search, then all champions played there (A-65) are listed, the most played by everybody first; typing narrows this list, and "All roles" ends it.
  - **S11** Given the list with the general strength was never loaded, then there is no choice of a role above the search.
- **Depends on:** POOL-004, POOL-009
