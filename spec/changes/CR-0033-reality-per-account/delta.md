# Delta of CR-0033

## MODIFIED

### REAL-001 Worked out by a click
- **Status:** approved · **Priority:** Later · **Since:** —
- **Requirement:** WHEN the player chooses "Work it out" on SCR-reality, THE SYSTEM SHALL work out the numbers of REAL-002 from the stored games for each own account, ticked or not, and keep them with the time until the next click.
- **Rationale:** The boss, 2026-12-29: "It is something which can be calculated by manual click, and is not always updated automatically. So it shows the last updated at time". And on 2026-12-31: "it calculates always for all but we can still see the data for a single account".
- **Scenarios:**
  - **S1** Given the first visit, then the page says what it does, shows no number and offers the button.
  - **S2** Given a result, then it says when it was worked out, from how many games of the ticked accounts and from which day on.
  - **S3** Given games that were loaded after the last click, then the numbers stay as they are, and the page says how many games are new.
  - **S4** Given a restart of the app, then the last result is still there.
  - **S5** Given it is being worked out, then the page says how far it is, and every other page can be used as always.
  - **S6** Given no stored game, then the page says so and leads to the accounts.
  - **S7** Given no connection and no key, then everything works: Riot is never asked.
  - **S8** Given a stored game that cannot be read, then it is left out, and the others count.
  - **S9** Given a result and another account is ticked or unticked, then the numbers follow at once, without a new click.

### REAL-002 The numbers
- **Status:** approved · **Priority:** Later · **Since:** —
- **Requirement:** THE SYSTEM SHALL show on SCR-reality the sums of the table below over all finished ranked games of the ticked own accounts, with the most in one game where the table asks for it.
- **Rationale:** The boss, 2026-12-29: "an overview like pentakills, game time estimate, deaths, kills, turrets destroyed, gold collected, whatever makes sense and is a reality check". And on 2026-12-31: "So calculate each and merge all selected basically".
- **Scenarios:**
  - **S1** Given games of 30 and 45 minutes on two own accounts, both ticked, then the time played is 1 hour 15 minutes.
  - **S2** Given a remake, a game Riot broke off, or a game of a team that no own account played, then it does not count.
  - **S3** Given two own accounts in the same game, both ticked, then the time counts once and everything else for both.
  - **S4** Given a number that Riot did not send for a game, then this game adds nothing to it; given no game with this number, then it is not shown.
  - **S5** Given a duration, then it is written in days, hours and minutes, the two largest of them that are not zero.
  - **S6** Given two own accounts and only one is ticked, then the numbers are those of this one alone, also from a game in which both played.
  - **S7** Given a ticked account without a game in the result, then it adds nothing; given that no ticked account has one, then the page says so and shows no number.

(The table of the numbers stays as it is.)

### REAL-004 What the numbers leave out
- **Status:** approved · **Priority:** Later · **Since:** —
- **Requirement:** THE SYSTEM SHALL say on SCR-reality which accounts the numbers are from, that only their loaded ranked games count, and that the real numbers are higher.
- **Rationale:** Riot gives no time for all years and modes, and an estimate would look like a fact (A-124). The boss, 2026-12-31: "it is not clear if it is data of ALL accounts or just the one selected".
- **Scenarios:**
  - **S1** Given a result, then this stands beside the time in the game, not only at the end of the page.
  - **S2** Given all own accounts are ticked, then it says "all 4 accounts"; given some of them, then their names, and from the fourth one on how many more.
  - **S3** Given two own accounts with the same name, then their tags tell them apart.
