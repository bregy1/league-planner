# CR-0114 Matches and teams from the leagues

- **Type:** change · **Status:** verified · **Opened:** 2027-01-02
- **Intent:** Our matches and the next enemy team get into the app without typing: by themselves from the Alpine League, by pasting a copied page from the Prime League.

## Why

The boss, 2027-01-01: "did we talk about getting the data from alpine and prime league? … we would get info in our app about matches, and the teams are automatically created". On 2027-01-02: "I allow to add league and tournament pages", "I just paste the html of a team … Then for adding a match copy a second html. This one shows also what players are in the lineup", "Alpine league you can go ahead and implement", "after other features".

## Affected

- IN SCOPE IMP-001 to IMP-010, a draft until now, sharpened in `product/from-the-leagues.md`.
- MODIFIED MATCH-001, MATCH-008 (living spec), NFR-PRIV-001 (CR-0065), SET-032 (CR-0085).
- **Screens:** SCR-teams, SCR-matches, SCR-match, SCR-facts, SCR-settings (one more source).

## How

- **Reading a copied page** is plain text work in the window, by what stands in it and not by where it came from: no script runs, nothing is loaded, and the core of the app only gets the listed parts.
- **The Alpine League** is a source like the others: a strict reader, the neutral sender, two seconds between two pages, and `robots.txt` first.
- **A match keeps what the league said last.** As long as the match has exactly that, it follows the page by itself. As soon as it has something else, a person entered it, and both are shown.
- **Five of one team** among the players chosen for a match are the line-up. Fewer take the place of the first line-up, as until now. So nothing changes for matches that exist, nor for apps of an older version.
- **The shared database needs no new step.** Time, page and links are new parts of a match and of a team that an older app leaves out, and a newer one then keeps its own. When somebody looked at the Alpine League stands in an entry of its own, which older apps do not read.

## Regression guards

- SCOUT-020.S1, SCOUT-020.S3: one substitute chosen for a role SHALL CONTINUE TO take the place of the starter.
- TEAM-007.S1: a match that nobody changed SHALL CONTINUE TO be sent to nobody after the update.
- MATCH-008.S1: another date SHALL CONTINUE TO leave the draft as it is.
- SCOUT-002.S1 to S4: names and OP.GG links SHALL CONTINUE TO be read from the same field.
- TEAM-008: a match somebody else writes SHALL CONTINUE TO be changed by nobody else.

## Risks

- A page can change its form on any day. Then the app says so, and everything can be entered by hand.
- How a page of the Prime League looks before the line-ups are handed in, and its English version, could not be seen. Both are read by the same marks; a page without line-ups gives the match alone.
- What a browser puts on the clipboard after "select all, copy": tried on 2027-01-02 with the two pages of the boss in Chromium (Chrome, Edge), which keeps everything this reader needs and leaves the secret of the session out. Firefox was not tried. The source text of the page works in any case.
- The Alpine League was read once for real on 2027-01-02 with the reader of the app, three pages, two seconds apart: a team with five matches, and both teams of one of them with their Riot IDs.

## Other spec updates

- `product/features.md`: IMP is approved.
- `design/screens.md`: SCR-teams, SCR-matches, SCR-match, SCR-facts.
- `tech/decisions/ADR-0003`: one more row for the Alpine League. `tech/sharing.md`: the new parts and the entry of the look.
- `product/assumptions.md`: A-462 to A-470.
- Docs in the app: a tutorial "Matches from the leagues", the list of sources.

## Impact

- New: `src/core/leaguePage.ts`, `src/core/leagueMatch.ts`, `src/sources/alpineLeague.ts`, `src/main/leagueLook.ts`, `src/main/leagues.ts`, `src/ui/leagues/`.
- Changed: `fixture.ts`, `lineup`/`roster`, `team.ts`, `entry.ts`, `schema.ts` with one migration, the stores of teams, matches and entries, `refresh.ts`, `main.ts`, the form of a team, the form and the head of a match, Face-off. Tests: `teams`, `fixtures`, `entries`, `comparison`, `matches`.

## History

- 2027-01-02 opened and approved: the boss asked for it, and allowed the assumptions to be made without them
- 2027-01-02 verified
