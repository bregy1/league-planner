# CR-0080 "About" and "Docs" in the library

- **Type:** change · **Status:** verified · **Opened:** 2027-01-01
- **Intent:** Somebody who is new to the app reads what it is for, and finds one place that explains how to set it up and how it calculates.

## Why

The boss, 2027-01-01: "I like to have an additional 'about' section in the library … We describe what the app aims to do, for people who are new to it! Then we move the 'maths' part and just create a docs page. The page is 2 main sections for now, one is Tutorials for dev tokens, Riot API keys etc. Focus on the why. The second section is basically maths, but all under docs. The docs should also talk about storage, where things are stored, how to back up, how teams are shared and 'user management' works."

## What changes

- The group "Library" stands in both areas: in Team "Champion labels", "Docs", "About", in Solo "Docs" and "About" (A-357). A friend who is new begins in Solo.
- The page "Maths" becomes the second section of "Docs". Its content stays as it is.
- Five tutorials come before it. The one about the shared team describes what is decided and says that it is not in the app yet; CR-0075 and the change for TEAM-007 bring it up to date.

## Regression guards

- SET-018, SET-019: the eight topics of the maths SHALL CONTINUE TO show the same formulas, examples and fixed numbers.
- SET-012: every page SHALL CONTINUE TO have a symbol, a name and a colour that are the same in the sidebar and at its head.
- SCOUT-023: in the area Team the players in tabs SHALL CONTINUE TO stay above the pages of the library.

## Content of "About"

Intro, in the words of the boss, smoothed: "League Team Planner is made to go along with the tools you already use, not to replace them. It takes your games from Riot and public numbers from pages such as OP.GG, and puts them together for you and your team. This is what we missed elsewhere:"

| Area | Line | Opens |
|---|---|---|
| Solo | All my accounts in one picture, side by side or combined | Profile |
| Solo | Statistics about me instead of averages: what I lose to, how often I get ganked or solo killed, what to work on first | Strengths |
| Solo | Counters and blind picks from the champions I really play, with my own results in them | Counter pick, Blind pick |
| Solo | My own champion pool, kept up by hand and by my games, with a learning plan. The team comparison uses the same pool | Champion pool |
| Solo | What the hours add up to, all accounts together | Reality check |
| Team | Two teams against each other, lane by lane, with a plan for how to win | Face-off |
| Team | A draft helper that knows the champions of these ten players, and says nothing when nothing is clear | Matches |
| Team | Scouting of every opponent: champions, habits, smurf accounts, and draft advice while a match is live | Teams |
| Team | What goes together in our own pools, with our own results | Synergies |
| Team | A history of our tournament matches with drafts and results | Matches |

Last line: where the numbers come from (the sources by name), and that Riot Games does not endorse the app (SET-006).

## Content of the tutorials

Each begins with the why, in one or two sentences, then at most five steps or facts, then a button to the place in the app.

1. **Riot key.** Why: only Riot knows which games you played, and Riot gives them only to somebody with a key. What for: matches, ranks, level and mastery of your accounts and of the teams you look at. What works without: everything that is stored already, public numbers, the draft, labels; what does not: new games and new players. Which one: a development key ends after 24 hours and is there at once; a personal key does not end, and Riot has to approve it. Steps as on SCR-setup. Safety: encrypted on this PC, sent only to Riot, in no saved file, never to be passed on to somebody else. Why loading takes a while: 100 questions in two minutes.
2. **My own AI.** Why: it puts the analysis of two teams into words; the app never needs it. What is sent and what never is (ASK-001 to ASK-008). Without a key: copy the prompt, paste the answer.
3. **Where my data is.** Why it matters: there is no account and no server, so nobody else has it. The folder by its name, what is in it, what can be loaded again from Riot, and what cannot (SET-022). How to move it (SET-009).
4. **Backup.** Why: the ratings, notes, drafts and teams are only here. Save as a file, when to do it, bring it back (SET-026, SET-027), what is not in the file.
5. **Shared team.** Marked "not in the app yet". Why: a team is entered once, and all five see the same. One code for each person, given by the one who set it up; no account, no password to remember. The own team is there at once, without joining. Everybody can change teams, players, accounts, enemy teams, matches and labels; the champion pool only its player. The app says who changed what, and something deleted can be brought back for 30 days. A code can be blocked for one person without the others noticing (TEAM-001, 003, 007, 012).

## Impact

`src/ui/Shell.tsx`, `App.tsx`, `PageSymbol`, `src/ui/pages/Maths.tsx` (becomes `Docs.tsx`), new `src/ui/pages/About.tsx`, `src/ui/docs/`, `maths.css`, texts in a new file for each language, `maths.spec.ts` and the tests that open the page "Maths". No migration, no new call of the service except opening an address or the folder, which exist.

## Other spec updates

- `design/screens.md`: SCR-docs (was SCR-maths) and SCR-about. `design/direction.md`: the table of pages. `design/tokens.md`: symbol and colour of both pages. `product/features.md`: section "Documentation".

## History

- 2027-01-01 opened and approved: the wish of the boss
- 2027-01-01 verified
