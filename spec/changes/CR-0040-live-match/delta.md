# Delta of CR-0040

## ADDED

### MATCH-013 Live match
- **Status:** approved · **Priority:** MVP · **Since:** CR-0040
- **Requirement:** WHILE a match is set live, THE SYSTEM SHALL show it at the top of the sidebar of the area Team, from where one click opens its draft as it was left.
- **Rationale:** The boss, 2026-12-31: "for easy access and to continue, in case other data was looked at".
- **Scenarios:**
  - **S1** Given a match, when "Set live" is chosen on SCR-matches, SCR-match or SCR-facts, then it opens and stands in the sidebar with the other team and how far the draft is.
  - **S2** Given a live match, when another one is set live, then this one takes its place, and the page says which one is no longer live.
  - **S3** Given another page, a player in a tab or the area Solo in between, when the entry is clicked, then the draft is there as it was left, on the same game.
  - **S4** Given "Close live match" or the X at the entry, then the entry is gone, and the match stays on SCR-matches with its draft.
  - **S5** Given the live match, then "Face-off" opens SCR-facts with its two teams, and from there one click leads back.
  - **S6** Given the app is closed and opened again, then the match is still live.
  - **S7** Given the live match is deleted, then the entry is gone as well.
- **Depends on:** MATCH-005, SCR-match
