# Delta CR-0056

## ADDED

None.

## MODIFIED

### ASK-001 Prompt for the two teams
- **Status:** approved · **Priority:** MVP · **Since:** —
- **Requirement:** WHEN the player chooses "Copy prompt" on the part "AI analysis" of SCR-facts, THE SYSTEM SHALL copy one text with the task, what is known about both teams, and the form of the answer.
- **Rationale:** The boss, 2026-12-29: "Export to prompt", with the data of the teams, what the AI shall do, and the format of the answer.
- **Scenarios:**
  - **S1** Given two teams, then the text has for each role of both sides the most played champions with games, win rate and games of the last 14 days, the labels of these champions, and how many games are behind it.
  - **S2** Given results of our team into a champion they play, from 5 games on, then they are in the text.
  - **S3** Given a match with games already played, then their picks, bans and results are in the text, and in a fearless match that is not over the champions that are gone. While the match is not over, the text says that these bans counted for their game only. Given only a match whose day is past, then its picks and bans are in the text as an earlier match, and nothing is gone.
  - **S4** Given any prompt, then no name of a player, an account or a team is in it, and no number from OP.GG or Lolalytics or worked out with one.
  - **S5** Given any prompt, then it asks for several options with reasons and not for one order, says that a number that is not in the text must not be made up, and names the patch.
  - **S6** Given a prompt was copied, then the page says so and how long the text is; the text can be read before it is copied.
  - **S7** Given a role without a player or without stored games, then the text says that nothing is known there.
  - **S8** Given a known name of a player, an account or a team in the own question or in the name of an own label, then the role or "our team" and "their team" stand there instead, also with a German or English "s" behind it, and for one word of a name of several words. Names of champions and labels of the app stay as they are.

## REMOVED

None.
