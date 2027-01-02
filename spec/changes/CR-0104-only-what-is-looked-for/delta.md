# Delta of CR-0104

## ADDED

None.

## MODIFIED

### SCOUT-012 Ten players at a glance
- **Status:** approved · **Priority:** MVP · **Since:** CR-0011
- **Requirement:** THE SYSTEM SHALL show on SCR-facts, in the part "Players", the five roles with the players of the chosen teams, their rank and number of games and their most played champions in the role, or one role with all champions of both players side by side.
- **Rationale:** The boss, 2026-12-28: "see what champs they play totally", "really compare the two teams"; 2026-12-29: "make it so it is good comparable", "it should be more subtle"; 2026-12-30: "the whole screen is taken when shown more. Just make the inner champion list scrollable".
- **Scenarios:**
  - **S1** Given 104 of 135 games in the role on Fiora, 63 won, then the row says 104 games and 61%.
  - **S2** Given all five roles, then of each player the six most played champions are seen, all others by scrolling inside the list of this player, and the page keeps its size.
  - **S3** Given two players of a role, then their ranks and games stand side by side, without a verdict who is better, and the page says that win rates are against players of their own rank.
  - **S4** Given a champion both teams play, one with fewer than 10 games, or a new one, then it is marked as such. New: 8 games or more in the last 14 days, at least 60% of all on it, and at least twice the share of the role it had in the games before; without any older game of the player nothing is new.
  - **S5** Given an enemy with 5 games or more in another role, then the most played champion there is named with that role.
  - **S6** Given two teams, then they stand in the order of SCOUT-025.S3.
  - **S7** Given a role without a player or a player without a game in it, then the column says so.
  - **S8** Given an archived team that was chosen on SCR-teams, then it is compared like any other.
  - **S9** Given a champion with half of the player's games in the role or more, and 20 games on it or 200,000 mastery points, then it carries the label "OTP" (A-99); not as long as only the mastery is shown (SCOUT-013).
  - **S10** Given 40 games or more, or 200,000 mastery points or more, then this number stands out.
  - **S11** Given "OTPs", "Many games", "High mastery" or "Both teams play it", then every list shows only the champions for which it holds, in the chosen order, and says so when there is none; "All" brings the others back. The place of every player stays.
  - **S12** Given champions without a ranked game in any role and with 50,000 mastery points or more, then they stand after the played ones, the most points first, with their points and "no ranked games". Mastery does not tell the role, and the page says so.
  - **S13** Given the order "Mastery", then all champions of every player stand by mastery points, the most first; at the start the order is "Games".
  - **S14** Given a champion of S12, then it has no share, no win rate, no ban value and no part in any advice.
  - **S15** Given a role is chosen, by its button or by its heading, then both players stand beside each other, each with one line for every champion: games, how much of all games that is as a bar, win rate and mastery, in columns below each other.
  - **S16** Given a champion both players of the chosen role play, then the pointer or the keyboard on one of the two lines makes the other one stand out too.
  - **S17** Given more lines than fit, then both lists scroll inside, and the names of the players stay.
  - **S18** Given "High mastery", then a champion with 200,000 mastery points or more that was played in another role only is in the list too, with its games and that role in place of a win rate, because that is good to know and hidden else; it has no part in any number, like those of S14.
  - **S19** Given a champion, then "both teams play it" holds only when somebody of each team has more than 10 games on it, in all roles together, or more than 30,000 mastery points, and it carries the sign ⇄; with the filter these stand first, and below them, paler, the champions of the role that both have played and one of them hardly.

## REMOVED

None.
