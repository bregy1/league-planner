# Delta of CR-0109

## MODIFIED

### CNTR-017 Blind pick lookup
- **Status:** approved · **Priority:** MVP · **Since:** CR-0042
- **Requirement:** THE SYSTEM SHALL name on SCR-blind the best blind pick for the chosen lane, first from the player's pool and in a second part among all champions, with the enemy picks that were entered.
- **Rationale:** The boss, 2026-12-31: "a small lookup for blind picks, or more like a presented recommendation"; "if 'my pool' is empty, make it clear and grayed out … just a text on hover is enough"; "'enemy picks', so it can be used not only in games".
- **Scenarios:**
  - **S1** Given the page is opened, then my main role is chosen and no enemy pick is entered; the first one offered is the jungler.
  - **S2** Given enemy picks, then the matchup into each of them counts and has a column of its own. The lane I pick for is not offered, because an opponent who is known is a counter pick; the page says so and leads there.
  - **S3** Given champions with less than 35% to be countered, then they are called "blind", those from 65% on "wait", the others between "ok". In the list the best total stands first, whatever it is called, because the total already contains what a counter costs.
  - **S4** Given champions that are not "wait" and less than 2 points behind into their picks together, then the one with the best total is named large, with every part of its number, and the next two behind it, each with "blind" or "ok".
  - **S5** Given none, then the page says "No good blind pick", advises to pick late and names the one that loses least; given no champion with enough public numbers, then it says only that.
  - **S6** Given "In general", then every champion of the lane is listed without own results, those of my pool are marked with my games and win rate, and the list can be cut down to them.
  - **S7** Given a champion with too few public games, then it stands at the end with "too few games" and no total.
  - **S8** Given no champion of mine in the lane, then "From my pool" is hatched, grey, marked "empty" and cannot be chosen, says why when it is pointed at or reached with the keyboard, and "In general" is shown; a line with empty places above the list says that these are all champions of the lane.
  - **S9** Given the box for their picks, then it is called "Enemy picks".
- **Depends on:** CNTR-005, CNTR-015, CNTR-016
