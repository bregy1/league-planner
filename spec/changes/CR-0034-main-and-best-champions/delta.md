# Delta of CR-0034

## ADDED

### STAT-027 Best champions
- **Status:** approved · **Priority:** Later · **Since:** CR-0034
- **Requirement:** THE SYSTEM SHALL show on SCR-overview and SCR-profile up to five champions the player wins most with, in an order in which few games count little.
- **Rationale:** The boss, 2026-12-31: "always nice to see the most played, but highest winrate of players too … sorted so that fewer matches contribute way less".
- **Scenarios:**
  - **S1** Given an average of 50%, a champion with 8 wins in 10 games and one with 60 wins in 100, then the second one stands first: each is pulled to the average of the shown games, and its own games count half at 50 (55.0 against 56.7).
  - **S2** Given a champion with fewer than 10 games, or one that is not above the average after this, then it is not in the row; without any champion left the row is not there.
  - **S3** Given a champion in the row, then it shows its picture, name, real win rate and number of games, and a hint on the row says how it is sorted.
  - **S4** Given a period, a queue, a role or ticked accounts, then the row follows them as the rest of the page does.
  - **S5** Given a click on a champion of the row, then SCR-champion opens as from the table of the most played ones.

## MODIFIED

### SCOUT-032 Players of a team at a glance
- **Status:** approved · **Priority:** MVP · **Since:** CR-0020
- **Requirement:** THE SYSTEM SHALL show each player of the open team as a card with the picture of the champion they play most in their role, the symbol of the role, name, rank, number of games, their most played champions and their accounts.
- **Rationale:** The boss, 2026-12-29: "players should be more differentiated"; "add an icon instead of the lane text". 2026-12-31: "show 3 as a minimum, but if there is champs a ton of games, show maybe up to 5".
- **Scenarios:**
  - **S1** Given a role, then its symbol stands on the card, with the word for the pointer and for screen readers; a suggested role (SCOUT-011) says so there.
  - **S2** Given a click on a card, then the profile of the player opens (SCOUT-037), and "Back" leads to the page Teams.
  - **S3** Given the accounts, then they stand at the foot of the card, small and in italics; for "me" it says that all own accounts count.
  - **S4** Given no game and no mastery yet, or no connection for the picture, then the card has a calm ground instead of a picture, and everything else is there.
  - **S5** Given substitutes, then they stand below the five in one row, with symbol, name and champions, and open in the same way.
  - **S6** Given a role without a player, then its card says so and leads to "Change players".
  - **S7** Given a player, then three champions stand on the card; a fourth and a fifth join them when the player has 30 games or more on each in their role.
