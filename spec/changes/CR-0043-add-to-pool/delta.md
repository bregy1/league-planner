# Delta of CR-0043

## ADDED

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
- **Depends on:** POOL-004, POOL-009

## MODIFIED

### POOL-001 All my champions on one page
- **Status:** approved · **Priority:** MVP · **Since:** CR-0007
- **Requirement:** THE SYSTEM SHALL list on SCR-pool every champion with a counted game of the ticked accounts and every one the player added, in the groups Main, Playing and Parked, with main role, games, win rate, estimate, difference to the average, likely range, last played, mastery, own rating and status. A champion in the learning plan is listed there instead.
- **Rationale:** J-03. All stored games count, not only the season, because the estimate weighs them by age.
- **Scenarios:**
  - **S1** Given 5 wins in 9 games with Ahri on account A and 1 win in 1 game on account B, both ticked, then her row shows 10 games and 60.0%; with only A ticked it shows 9 games and 55.6%.
  - **S2** Given 6 games mid and 4 top with a champion, then its main role is mid.
  - **S3** Given champions in the group Parked, then only their number is shown until "Show" is chosen.
  - **S4** Given the filter "Jungle", then only champions with the main role jungle are listed; period and queue chosen on other pages do not count here.
  - **S5** Given the rows, when a column header is activated, then the rows are sorted by it inside each group, and once more turns the order round. At the start the most played stand first. A champion without a value stands last either way.
  - **S6** Given a champion on this page with a game, when it is activated, then SCR-champion opens for it with all games and all roles.
  - **S7** Given no ticked account or no game, then the page says so as SCR-overview does; the learning plan stays.

### POOL-009 Mastery
- **Status:** approved · **Priority:** MVP · **Since:** CR-0007
- **Requirement:** WHEN an account is updated, THE SYSTEM SHALL fetch its champion mastery with one request, at most once an hour, and show the points of the ticked accounts together.
- **Rationale:** Shows experience from before the stored games. As few requests as possible. The boss, 2026-12-31: "in champion pool, would be nice to also see the champion mastery".
- **Scenarios:**
  - **S1** Given 300,000 points on account A and 12,400 on account B, both ticked, then "312k" is shown.
  - **S2** Given an update 10 minutes after the last one, then mastery is not asked for again.
  - **S3** Given Riot does not answer this request, refuses it or asks for a break, then the last stored points stay, the key counts as accepted and the matches are loaded.
  - **S4** Given a champion without points, then "–" is shown.
  - **S5** Given a window of 960 x 600, then the column is visible on SCR-pool; the difference to the average gives way first.
- **Depends on:** ACC-011

## REMOVED

None.
