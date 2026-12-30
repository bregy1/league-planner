# Delta CR-0022

## ADDED

### DRAFT-018 Who picks early
- **Status:** approved · **Priority:** MVP · **Since:** CR-0022
- **Requirement:** WHILE a pick is next and two or more roles of ours are open, THE SYSTEM SHALL say which of them should pick early and which should wait, from the chance of being countered.
- **Rationale:** The boss, 2026-12-30, on "a hint which of your five should pick early": "okay 1-4".
- **Scenarios:**
  - **S1** Given an open role whose opponent has not picked, then the champion with the smallest chance of being countered counts, among the best known one and those less than 2 points behind it; under 35% the role stands under "pick early", from 65% on under "wait", each with the champion and the chance.
  - **S2** Given a role whose opponent has picked, then it stands under "can answer now", with the champion they picked.
  - **S3** Given a role in between, without a known champion or without a number, then it is left out; if no role is left, the hint is left out.
  - **S4** Given the hint, then the advice of DRAFT-012 and its order do not change.

## MODIFIED

### SCOUT-029 Champions they can play
- **Status:** approved · **Priority:** MVP · **Since:** CR-0019
- **Requirement:** THE SYSTEM SHALL list for each player of a chosen team the champions of the role that they play, the one we would pick first on top, with its value and the chance of being countered when it is picked blind.
- **Rationale:** The boss, 2026-12-29: "show the champs and sort by what you would pick"; "Lot of champs are not blindpickable"; "this should show champions which can be blind picked".
- **Scenarios:**
  - **S1** Given a second team, then the value is the one of DRAFT-012 before the draft: how well the player plays it, how strong it is, and its matchups against what the enemies probably take. Without one it leaves the matchups out.
  - **S2** Given champions with fewer than 10 games (and not known by mastery, DRAFT-013), then they stand after all others, say "few games" and have no value.
  - **S3** Given a known champion with a chance under 35%, then it says "blind pick"; from 65% on it says "wait for their pick"; between them it shows only the chance. The chance is the one against the opponent of the role, else the general one. Without either it shows none. Under 5% and over 95% it says only that.
  - **S4** Given a click on a champion, then at most three short sentences say why, among them the champion it loses to, and below them one sentence with both chances.
  - **S5** Given "Can be blind picked", then only those that say "blind pick" are listed.
  - **S6** Given "What they can play", then the same is shown for the other team, seen from them.
  - **S7** Given more than eight champions, then the list scrolls inside.
  - **S8** Given "Good as an answer", then only the champions are listed that are 2 points or more ahead of a champion the opponent knows, and each names these champions, at most three. Without a second team it lists those that say "wait for their pick": their matchups are the furthest apart, so they are the best answers too.
  - **S9** Given the same champion in general and against an opponent, then the general chance is the one against somebody who plays seven champions of the role as often as everybody does, and the other one is about the known champions of exactly this opponent.

The chance of being countered:

- A **counter** is a champion against which it is 2 points or more behind what both are worth in general.
- **Spread:** how far the matchups of a champion in its role are apart, each weighted by its games. What comes from chance alone is taken off: spread² = seen spread² − 2500 × number of matchups / games.
- **One champion of the opponent:** the matchup is pulled to the mean of all its matchups, the more the fewer games it has. The chance that it is a counter is the part of the bell curve below −2 points.
- **All of them together:** 1 − the product of (1 − chance of each).
- With fewer than 10,000 games of a champion in its role the spread is not known, and there is no general chance. Then the chance against the opponent needs a number against each of their known champions, and each number is pulled to 0 like in the advice (with 1,000 games it counts half).
