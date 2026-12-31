# Delta of CR-0047

## ADDED

### ACC-016 Links to other sites
- **Status:** approved · **Priority:** MVP · **Since:** CR-0047
- **Requirement:** THE SYSTEM SHALL offer for every account the pages of this player at OP.GG, at League of Graphs and the live game at Porofessor, to open in the browser or to copy.
- **Rationale:** The boss: "drop 2 links the user can copy, the op.gg and the leagueofgraphs link" and "whenever adding op.gg link add the porofessor live game too".
- **Scenarios:**
  - **S1** Given an account, when one of the three pages is chosen, then the default browser opens it for the region and the Riot ID of this account.
  - **S2** Given an account, when copying is chosen, then the addresses of all three are in the clipboard, one per line, and the app says so.
  - **S3** Given a Riot ID with spaces, accents or other letters, then the address leads to the same player.
  - **S4** Given an account without any stored game, or one that Riot does not find, then the links are there all the same.
  - **S5** Given a player with several accounts, then the menu of each account leads to this account, and the card of the player to the account with the most games.
  - **S6** Given an open team, when "All at OP.GG" is chosen, then one page opens with the account with the most games of each player of the lineup.
  - **S7** Given no click, then nothing is sent to any of these sites.

## MODIFIED

None.

## REMOVED

None.
