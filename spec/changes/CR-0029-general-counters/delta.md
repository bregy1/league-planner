# Delta of CR-0029

## ADDED

### CNTR-016 General counters
- **Status:** approved · **Priority:** MVP · **Since:** CR-0029
- **Requirement:** WHERE an enemy is chosen, THE SYSTEM SHALL offer on SCR-counter beside "What I can play" a second tab "General counters" with every champion played in the role, by the win rate everybody has with it against this enemy.
- **Rationale:** The boss, 2026-12-31: "it would still be nice to be shown also champs I don't play … do 2 tabs, so the 'I can play' tab, and the 'what is general counter'."
- **Scenarios:**
  - **S1** Given an enemy that is chosen anew, then "What I can play" is open, whatever was open before; coming back from another page, the tab is the one that was left.
  - **S2** Given the second tab, then each row has the champion, the win rate to expect, the matchup in points, the public games behind it and the champion in general, the highest win rate first, and every column sorts. The win rate is 50%, plus the general strength of the champion, minus that of the enemy, plus the merged matchup (CNTR-003).
  - **S3** Given a champion the player has played in this role, also one played more in another role, then its row is marked and names the games in this role.
  - **S4** Given a champion with fewer than 1,000 public games against the enemy, then it is none of the three at the top.
  - **S5** Given the numbers of the enemy were never loaded, when the tab is opened, then they are loaded, the page says so meanwhile, and the rows come without another click. Without an answer of any source a sentence says so.
  - **S6** Given the second tab, then own results never count, and the choice of CNTR-013 and its label are not there.
- **Depends on:** CNTR-001, CNTR-003, CNTR-006

## MODIFIED

### CNTR-001 Load the public numbers
- **Status:** approved · **Priority:** MVP · **Since:** CR-0009
- **Requirement:** THE SYSTEM SHALL load for each champion of the pool in its main role, and afterwards for each champion the own team plays often (A-77) in the role of its player, the games and wins against every lane opponent from OP.GG and Lolalytics, one request at a time and in the background.
- **Rationale:** ADR-0003: two sources, only the player's pool and the own team, politely. The boss, 2026-12-31: general counters of a chosen enemy.
- **Scenarios:**
  - **S1** Given 12 champions in the pool, then besides one list with the general strength of all champions only these 12 are asked for, never two requests at once, with a pause between them, and the pages stay usable meanwhile and say "4 of 12 loaded".
  - **S2** Given a parked champion, when it is set to Playing, then its numbers are loaded without a restart.
  - **S3** Given a champion in the learning plan without a game, then the role it is played in most by others counts as its main role.
  - **S4** Given a request, then it holds the champion, the role and the name of the program, and nothing about the player.
  - **S5** Given an own team, then the champions of the team mates follow after the own ones, at the same pace; champions of the enemy are not asked for, apart from S6.
  - **S6** Given an enemy for which "General counters" is opened (CNTR-016), then this one champion in this role is asked for before all others, once and by the rules of CNTR-002, and it does not count in "4 of 12 loaded".
- **Depends on:** POOL-004, NFR-PRIV-001

## REMOVED

None.
