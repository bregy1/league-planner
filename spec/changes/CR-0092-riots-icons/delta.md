# Delta of CR-0092

## MODIFIED

### STAT-024 Highest rank
- **Status:** approved · **Priority:** MVP · **Since:** CR-0016
- **Requirement:** THE SYSTEM SHALL show on every profile the highest rank of the chosen accounts in the chosen queue.
- **Rationale:** The boss, 2026-12-28: "I like the highest rank to be displayed, it just looks good"; 2026-12-29: "Solo chosen: show the solo rank. Flex chosen: the flex rank. None chosen: the highest."
- **Scenarios:**
  - **S1** Given accounts in Gold II and Emerald IV, both chosen, then "Emerald IV" stands there with its points, the name of the account and the emblem Riot gives this tier.
  - **S2** Given two accounts in the same tier and division, then the one with more points counts; from Master on only the points count within a tier.
  - **S3** Given no chosen account with a rank in the chosen queue, then "no rank in this queue" stands there.
  - **S4** Given "All", then the highest rank of any queue is shown, with the name of its queue.
  - **S5** Given "Flex", then only flex ranks count, also when a solo rank is higher.
  - **S6** Given "Tournament", which has no rank, then the highest rank of any queue is shown.

### SCOUT-032 Players of a team at a glance
- **Status:** approved · **Priority:** MVP · **Since:** CR-0020
- **Requirement:** THE SYSTEM SHALL show each player of the open team as a card with the picture of the champion they play most in their role, the symbol of the role, name, rank, number of games, their most played champions and their accounts.
- **Rationale:** The boss, 2026-12-29: "players should be more differentiated"; "add an icon instead of the lane text". 2026-12-31: "show 3 as a minimum, but if there is champs a ton of games, show maybe up to 5". 2027-01-01: "for lanes and roles use the same icons as riot does, ideally also for ranks".
- **Scenarios:**
  - **S1** Given a role, then its symbol stands on the card, the one of the League client, with the word for the pointer and for screen readers; a suggested role (SCOUT-011) says so there.
  - **S2** Given a click on a card, then the profile of the player opens (SCOUT-037), and "Back" leads to the page Teams.
  - **S3** Given the accounts, then they stand at the foot of the card, small and in italics; for "me" it says that all own accounts count.
  - **S4** Given no game and no mastery yet, or no connection for the picture, then the card has a calm ground instead of a picture, and everything else is there.
  - **S5** Given substitutes, then they stand below the five in one row, with symbol, name and champions, and open in the same way.
  - **S6** Given a role without a player, then its card says so and leads to "Change players".
  - **S7** Given a player, then three champions stand on the card; a fourth and a fifth join them when the player has 30 games or more on each in their role.
