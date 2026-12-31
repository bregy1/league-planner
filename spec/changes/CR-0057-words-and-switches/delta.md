# Delta of CR-0057

## ADDED

### SET-021 Show or hide the page Statistics
- **Status:** approved · **Priority:** MVP · **Since:** CR-0057
- **Requirement:** THE SYSTEM SHALL show the page Statistics in the sidebar only while the player has switched it on in the settings.
- **Rationale:** The boss, 2026-12-31: "a bit useless … maybe add in the settings to show or hide the statistics page actually for now", until it is designed anew.
- **Scenarios:**
  - **S1** Given the app is used for the first time or updated to this version, then the page is hidden, and the settings have a tick "Show the page Statistics".
  - **S2** Given the tick is set, then the page stands in the sidebar at once and after a restart, and "Open statistics" on the profile leads to it.
  - **S3** Given the page is open and the tick is taken away, then the profile is the page that opens in the area Solo.

### SET-022 The data is only on this PC
- **Status:** approved · **Priority:** MVP · **Since:** CR-0057
- **Requirement:** THE SYSTEM SHALL say on the first page of an empty app and in the settings that everything is stored only on this PC, in which folder, and what a backup of it saves.
- **Rationale:** The boss, 2026-12-31: "For the user it has to be clear that his profile is NOT stored online … and which folder they need to back up."
- **Scenarios:**
  - **S1** Given no key or no account yet, then the page says it in at most three short sentences, names the folder, and has a button that opens it.
  - **S2** Given the settings, then the same stands beside the data folder: matches of the last two years can be loaded again from Riot; teams, drafts, notes, ratings, labels and the ranks of past seasons cannot.
  - **S3** Given another folder is chosen, then the hint names the new one.
  - **S4** Given the first account is there, then the hint is no longer on the pages, only in the settings.
- **Depends on:** SET-009

### SCOUT-048 Face-off begins with the players
- **Status:** approved · **Priority:** MVP · **Since:** CR-0057
- **Requirement:** THE SYSTEM SHALL list "Players" as the first part of SCR-facts and open it on the first visit.
- **Rationale:** The boss, 2026-12-31: "move the players tab on the very left, it is the first one to see".
- **Scenarios:**
  - **S1** Given the first visit since the start of the app, then "Players" is the first of the parts and the open one.
  - **S2** Given another part was chosen, then it is still open after another page was visited.
  - **S3** Given a match leads to this page, then the part that was open stays open.

### SCOUT-049 What the champion labels are for
- **Status:** approved · **Priority:** MVP · **Since:** CR-0057
- **Requirement:** WHEN the player points at or presses the question mark on SCR-labels, THE SYSTEM SHALL explain what the labels are, where they come from and what uses them.
- **Rationale:** The boss, 2026-12-31: "add more info what this is, so this is a managed library for doing the analysis … hide that in a popover and a question mark icon, mildly visible but seeable".
- **Scenarios:**
  - **S1** Given the mouse or the keyboard, then the text opens at the question mark beside the name of the page and closes with Esc, a click elsewhere or when the pointer leaves.
  - **S2** Given the text, then it names the pages that use the labels, and says that a change counts there at once and stays after a new patch.

### ASK-006 The prompt is seen
- **Status:** approved · **Priority:** MVP · **Since:** CR-0057
- **Requirement:** WHILE a prompt can be made, THE SYSTEM SHALL show it on the part "AI analysis" as a document with a symbol, its length, the number of games behind it and its first lines.
- **Rationale:** The boss, 2026-12-31: "I want to see more clear that something was generated, some sort of icon or preview text or whatever. The copy button stays."
- **Scenarios:**
  - **S1** Given two teams, then the document is there without a click, and the whole text opens and closes in it.
  - **S2** Given a question is ticked or typed, then the document follows and says for a moment that it is new.
  - **S3** Given "Copy prompt", then the document says that it was copied and what to do next.
  - **S4** Given an analysis, then the symbol for "written by an AI" stands at its head, at every list in it and at its entry under "Earlier".
- **Depends on:** ASK-001

## MODIFIED

### CNTR-013 Which results count
- **Status:** approved · **Priority:** MVP · **Since:** CR-0010
- **Requirement:** THE SYSTEM SHALL offer at the top right of SCR-counter which results count (official statistics, official statistics plus my results, only my results), calculate every win rate in a matchup from these alone, and name the choice in a label below the enemy champion.
- **Rationale:** Boss, 2026-12-28: to switch between "official counters" and "myself playing", because few own games may mislead. Boss, 2026-12-31: "'All players' can be renamed to 'official statistics' and then visually it shows 'plus my results', small and very specific".
- **Scenarios:**
  - **S1** Given "Official statistics", Ahri with 51.0% and Zed with 51.2% in general, and a merged matchup of +2.4, then Ahri into Zed is 52.2%, whatever the player's own games say: 50%, plus the general strength of the own champion, minus that of the opponent, plus the matchup.
  - **S2** Given another choice, then the order of the list, the three at the top and the label follow it.
  - **S3** Given "Official statistics", then own record, gold, mark and note are still shown, and the parts of the chosen row say that the own games do not count.
  - **S4** Given the first visit, then "+ my results" is chosen (CNTR-004); the choice stays while the app is open.
  - **S5** Given "Only my results", then the win rate is made of the own average, the own results on the champion, and the own games in the matchup, each pulled as in POOL-002 and CNTR-004, but without the general strength and the matchup of everybody.
  - **S6** Given "Only my results" and a champion never played into this enemy, then it has no win rate to expect, stands below all others and is none of the three at the top; if that is all of them, a sentence says so.
  - **S7** Given "Only my results", then the list has no column with public numbers, and the parts of the chosen row show them as not counted.
  - **S8** Given "+ my results", then the label below the enemy says "Official statistics" and, set apart in its own colour, "+ my results".
- **Depends on:** CNTR-003, CNTR-004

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
  - **S8** Given no champion of mine in the lane, then "From my pool" is grey and cannot be chosen, says why when it is pointed at or reached with the keyboard, and "In general" is shown.
  - **S9** Given the box for their picks, then it is called "Enemy picks".
- **Depends on:** CNTR-005, CNTR-015, CNTR-016

### SET-018 Maths (was: "How it is calculated")
- **Status:** approved · **Priority:** MVP · **Since:** CR-0046
- **Requirement:** THE SYSTEM SHALL explain on the page SCR-maths, called "Maths", how it works out the champion pool, counters, blind picks, bans, the pick advice, lanes and synergies, each with the question it answers, the formula in words, one worked example, and what the number does not know.
- **Rationale:** The boss, 2026-12-31: "I really like to have an overview how counters are calculated for example. It has to be well structured, not bloated, but still with detail"; and later: "rename this section to math or something similar".
- **Scenarios:**
  - **S1** Given a topic is chosen, then only this one is there; when the player comes back to the page, then it is still chosen.
  - **S2** Given the worked example of a topic, then every step shows its numbers, and the results are worked out by the same functions as everywhere else in the app.
  - **S3** Given a window of 1366 x 768, then the question, the formula and the example of each topic are seen without scrolling.
  - **S4** Given no account, no team and no internet, then the page is complete all the same.
  - **S5** Given the examples, then their champions are real and their players and numbers are marked as invented.

## REMOVED

None.
