# Feature map — League Team Planner

| Prefix | Area | Purpose | Release | Priority | Spec |
|---|---|---|---|---|---|
| SET | Setup and settings | Key, language, backup, app window | v1 | MVP | implemented |
| ACC | Accounts and update | Own accounts, fetching and storing matches, whose data is shown | v1 | MVP | implemented |
| STAT | Overview and graphs | Combined statistics with filters | v1 | MVP | implemented |
| POOL | Champion pool | Estimate, own rating, learning plan | v1 | MVP | implemented |
| CNTR | Matchups and counters | Merged counters, own marks and notes, what to play | v1 | MVP | implemented |
| LIVE | Live game | Who am I playing with and against | v1 | MVP | approved |
| TEAM | Teams | Create, invite, share champion pools | v2 | later | draft |
| DRAFT | Overview and draft | Facts to read before the match, questions for the draft; later picks against a whole team | v2 | MVP | implemented |
| MATCH | Matches | Matches in the leagues with their games, drafts and results | v2 | MVP | implemented |
| SCOUT | Enemy team and comparison | Compare the own team with the next opponent before match day | v2 | MVP | implemented |
| SYN | Synergies | Which champions go together, what answers them, and what a team lacks | v2 | MVP | approved |
| ASK | Ask an AI | A prompt with both teams for any AI, and its answer beside our numbers; chats with the own AI about a game, a profile, a team or a match | v2 | MVP | approved |
| LOOK | Account lookup | Look at other people's accounts, keep friends, let the rest go | v2 | later | approved |
| GAME | One game in detail | Everything about one finished game, opened from the last games: both teams, and one value at a time for all ten players | after the release | low | approved |
| REVW | Game review with AI | Explain a finished game, explain draft suggestions | v3 | later | not started |
| REAL | Reality check | How much of my life went into this game, with a wink | v2 | squeezed in | approved |
| IMP | From the leagues | Matches and teams from the Alpine League by themselves, from the Prime League by a pasted page | after the release | later | approved |
| MODE | Normals, ARAM and Arena | How do I do outside of ranked, and how much time goes there | after the release | low | approved |

"Implemented" covers the requirements written so far. Of slice 7, the language (CR-0068), the saved file (CR-0069) and the installer (CR-0065) are built; the first release is open.

## Date to keep

**Middle of January 2027:** the next match of the team. By then the enemy team and the comparison (SCOUT) are ready. Order kept by the boss on 2026-12-28: champion pool, counters, then the comparison; the live game follows after it.

## Release cut

**v1 is useful alone.** It needs no shared data, no team and no AI. It delivers the north star (all accounts in one picture) with its first two slices.

**One change against the brief:** counters against a whole enemy team move from v3 to v2. They use the same formula as the lane counter, summed over five enemies, and the data for it is available (ADR-0003). v3 is then only about AI.

## Build order

Each slice is one change request and ends in something usable.

| Slice | Content | You can then … |
|---|---|---|
| 0 | App window, local database, settings with key check, English texts, test setup | start the app and store your key |
| 1 | Accounts, match update, account boxes, combined key numbers and recent games | see all accounts together (north star) |
| 2 | Trend, breakdown by champion and role, gold difference at 15 minutes, all filters | use it instead of a stats site |
| 3 | A page per champion with its graphs, hardest and best matchups from own games, solo and flex side by side, new look | see where you win and against whom you lose |
| 4 | Champion pool, estimate, own rating, learning plan | plan what to learn |
| 5 | Matchups from OP.GG and Lolalytics, marks, notes, "what do I play?", with or without own results | use it in champion select |
| 6 | Live game, with a link to all players of the lobby | see who you play against |
| 7 | Installer, update from GitHub, backup, German, polish | give it to a friend for a try |
| 8+ | v2: enemy team and comparison (needs no shared data, see SCOUT), shared database, teams, draft | prepare a match day, draft together |
| after teamplay | Short documentation of the features and their maths (see Documentation) | look up how a number is made |
| last | Account lookup with guest accounts (LOOK) | look at friends the same way as at yourself |
| after the release | One game in detail, from the list of the last games (GAME); low priority, because other sites have it (boss, 2026-12-31) | see what happened in a game without leaving the app |
| built (CR-0048) | Choose seasons (see STAT); small, fits between any two slices | look at one season or several together |
| in between | Reality check (REAL): a page of its own that only reads what is stored, so it is built beside the other work, from 2026-12-30 on (boss, 2026-12-29) | laugh about your deaths, and see your hours |

## SET — Setup and settings

- Enter and check the Riot key; clear message when it has expired — MVP
- Language (CR-0068), folder of the database, export and import of all own data as one file (CR-0069) — MVP
- State of every outside source (last success, last error) — MVP

## ACC — Accounts and update

- Add an account by Riot ID and region, remove it, put it in order — MVP
- Tick accounts on and off; click a name to see only that one; the choice stays when changing pages — MVP
- Update on start and by button; first load newest first, continues after a restart — MVP
- Matches are stored for good, because Riot only keeps them for a limited time — MVP

## STAT — Overview and graphs

- Win rate, KDA, CS per minute, gold against the lane opponent at 15 minutes, vision, for the selected accounts together — MVP
- A page per own champion: against the own average, after the lane, by game length — MVP
- Hardest and best matchups from own games, against the lane opponent, any enemy or a duo — MVP
- A profile with the queues as tabs; several accounts together are "Combined accounts", and "All accounts" shows them side by side (boss, 2026-12-31) — CR-0058
- Normals, ARAM and Arena in the list of games, on a click, never counted (boss, 2026-12-31) — CR-0059
- Strengths: what the player does better and worse than the lane opponents, what to work on first, what they struggle against, how often they are ganked, and the same for the whole team (boss, 2026-12-31) — CR-0067, takes the place of the breakdown table
- Recent games — MVP
- Ranks outlive the season: the highest and the last rank seen are kept for every account, queue and season, and the last one counts while there is none in the current season (boss, 2026-12-31) — CR-0050
- Filters for period, queue and role. Each page shows only the ones that help there, and never applies a filter it does not show — MVP
- Choose one season or several together, like the accounts; offered are the seasons with stored games (boss, 2026-12-28) — built (CR-0048)
  - No button "load season x": the first load of an account already takes every ranked game Riot still has, which is two years back; there is nothing older to be had (ADR-0003). For last season's games the gold at 15 minutes stays unknown, because Riot keeps that data for one year only

## POOL — Champion pool

- Champions already played are loaded with games, mastery and estimate — MVP
- Estimate with likely range, compared with the player's own average (ADR-0005) — MVP
- Own rating from 1 to 5, and a plain sentence where it disagrees with the results — MVP
- Status per champion: main, playing, learning, parked, bad at it (never recommended; boss, 2026-12-31); sorted by the app, changed by the player — MVP
- Champions to rely on, per role; suggestions what to learn from own games — MVP
- Learning plan: goal in games, progress, short note; champions can be browsed by role — MVP

## CNTR — Matchups and counters

- For one own champion: all opponents of the role, hardest first, merged from the sources, with the single sources visible — MVP
- Own record against each opponent — MVP
- Own mark (hard or easy) and a note per matchup — MVP
- "They picked this. What do I play?": own pool ranked by matchup and by how well I play each champion — MVP
- Who is ahead in the lane at 15 minutes, for each pair (boss, 2026-12-31) — CR-0063
- With or without my own results, and which part of a number comes from where — MVP

## LIVE — Live game

Specified in `live-game.md` and built as the page "Live game" (CR-0117), once the game runs.

- Find out which own account is in a game — MVP
- Both teams by lane with rank, champion mastery and lane matchup — MVP
- Own note and record for the lane opponent — MVP
- Works from the game itself if Riot's service does not answer (champions only, no ranks) — later
- **The lobby at a glance**, above all for flex and ranked 5v5 (boss, 2026-12-28), in two steps:
  1. A button that opens one page in the browser with all players of the lobby (multi-search) — CR-0117
  2. A summary of all players inside the app: rank, most played champions, recent form. It has to be there within seconds — CR-0117
- **Champion select streamed into the app** (boss, 2026-12-31, "the breaking feature"): picks and bans come in by themselves, and Counter pick and Blind pick use them, shown by a "live game" icon that can be ticked off. Noted only, see `notes/2026-12-31-live-game-solo.md` — later

**To check before the lobby is specified:**

- Whether the app can see the names in a lobby or champion select at all, and in which queues Riot hides them. Hidden names stay hidden; the app does not work around that.
- Whether OP.GG's interface (ADR-0003, already used for the counters) also gives a summary of a player, fast enough for ten players. League of Graphs can only be linked to: it blocks programs that read its pages (ADR-0003).
- Whether Riot's own service is fast enough for it: rank and mastery are few requests per player, the last games are many.

## TEAM — Teams

- An activation code for each person, handed out by the boss and entered once in the settings; one person can be blocked (boss, 2027-01-01; ADR-0015) — CR-0075
- **Shared data, no own server** (boss, 2026-12-28): the matches of the team are in one online database, which every app reaches by itself. Whoever has entered a Riot key loads and writes, everybody else reads; one key is enough for the team. The database is Neon (ADR-0008) — CR-0075, CR-0084, CR-0085
- **The database is a cache** (boss, 2026-12-28): apps calculate everything themselves. Every app keeps a local copy of what it uses and of what its player typed in, so the database can be emptied or moved without a loss. Everything in it has a version of its format and the time it was loaded — CR-0084, CR-0085
- **Loaded on demand, no regular job** (boss, 2026-12-28): only accounts somebody looks at are loaded — CR-0071
  - An account that was never loaded, or is outdated when somebody opens it, becomes an update request in the database, once per account, whoever asks. The page shows what there is and how old it is
  - Outdated means last checked more than two hours ago (boss, 2027-01-01, before: 24 hours). A match never changes, so it is never loaded again
  - **The own accounts and the own team are refreshed by themselves** every two hours, and an account that somebody opens on several days in a row once a day for a few more days (boss, 2027-01-01) — CR-0071
- **Loading for the others** (boss, 2026-12-28 and 2027-01-01): an app with a Riot key loads the open requests by itself; only before a big load it asks, with the number of accounts and the time it will take — CR-0086
  - All of them, a selection, or later; can be paused, goes on where it stopped, also after a restart, and can be cancelled
  - If the key has expired, the question asks for a new one first
- **Nothing is deleted from the shared database** as long as there is room (boss, 2026-12-28) — CR-0084
- Registered team mates are known players in the sense of SCOUT: a dropped name brings all their accounts — CR-0085
- Everybody in the team sees everything of everybody, except private notes — CR-0084, CR-0085
- Overview of the own team, also without an opponent — CR-0020
- Post a team overview into a Discord channel — idea

## DRAFT — Draft helper

- **Page Draft with questions** (boss, 2026-12-28; mockup `draft.html`): every question shows its short answer, a click shows how it comes about. Together with the board and the bans of the comparison — MVP, see `draft.md`
  - What do we ban? · What do we draft botlane? (also jungle and mid, top and jungle) · How do we counter X? (the lane first, then help from other roles) · What do we pick first? · Where are they thin? · What could they ban from us? · What is left for the next game?
- Who can play what, by player and role — built, "Players" in Face-off
- **Draft tool inside a match** (boss, 2026-12-28; mockup `matches.html`): looks like the champion select, roles by themselves, fearless unless switched off, live advice for picks and bans, silent where the numbers say nothing — next, see `draft.md` from DRAFT-009 on and ADR-0009
- **Picking section** (boss, 2026-12-28), becomes part of the draft tool: enter the bans and picks of both teams as they happen in the League client, choose the role to pick next, and get the best champions for it — built, see `draft.md`
  - Out of the pool of the player in that role, against all enemies picked so far, without the banned and taken champions
  - Suggestions for the own bans, from the pools of the enemy team (SCOUT) and what is hard for the own one; replaces the page "Bans" the solo part had until CR-0010
- Every suggestion shows its parts (lane, other enemies, own team, player) and "good into 3 of 5" — built, see `draft.md`
- Plain warnings: only magic damage, no front line, champion hardly played — built (DRAFT-016, CR-0052)
- Champions used in earlier games of a series are blocked (fearless draft) — built, see `draft.md`

## MATCH — Matches

- **Page Matches in place of Draft** (boss, 2026-12-28; mockup `matches.html`): two teams, a date, Alpine or Prime League, with or without a draft, any number of games, kept until deleted — next, see `matches.md`
- More statistics about the games of the team only — CR-0107, CR-0120
- **Matches and teams from the leagues:** see IMP

## SCOUT — Enemy team and comparison

For the matches in the Alpine League and the Prime League (boss, 2026-12-28). A day or two before the match the opponents are known; their names go in once, and the app has the time to load them.

- **Enemy team:** a name, the league, the match day, and the Riot IDs of all players, substitutes included; several accounts per player. Loads in the background and can be renewed before the match; moves to an archive 14 days after it, with everything loaded (boss, 2026-12-28) — MVP
- **Comparison of the two teams**, role by role — MVP
  - All champions both teams play, with games, win rate and last played
  - What to ban: players with one main champion, most played champions, and how much a ban takes away from the player
  - Possible counters out of the own champion pools, with the parts of the result (ADR-0005)
  - Champions that are gone in a fearless series or banned are left out with one click
- **Page Face-off with facts** (first called Overview; boss, 2026-12-28; mockup `draft.html`): a list to read through before the match, the most useful fact first, each with what it means for us and a way to the matching question of the page Draft — MVP, see `draft.md`
- **Changes to what is built** (boss, 2026-12-28; mockup `matches.html`), for the next change request — next
  - A team needs no match day and no league any more, both belong to the match. It is archived 14 days after its last match; without a match it stays
  - Face-off shows all ten players with their champions again, beside the facts. One-tricks, many games, high mastery and champions of both teams stand out
  - A click on a player or a champion opens the details, with a clear way back, or in a tab that stays until it is closed
  - Facts write every player with the role: "Name (Role)", the one set by hand or found by the app
- **A team out of five dropped names** (boss, 2026-12-28): a name that belongs to a known player brings all accounts of this player, the others count as they are. Known are the own accounts and the players of all teams, archived ones too — next
- **Games of the league itself** (tournament codes) in the champions of a player. Riot delivers them (tested on 2026-12-28). In a league with many second accounts these are the only games that surely show what somebody plays there — proposed as the next step
- **Few games on this account:** say so when an account looks like a second one, so that nobody trusts its numbers too much — idea

**Needs no shared data:** both teams can be loaded by their Riot IDs. With the shared database (TEAM), the own ratings of the team mates are added.

**Requests:** the champion mastery of a player is one request and shows the whole pool at once; 100 games of each of seven players are about 700 requests, some 16 minutes. So mastery comes first and the games follow in the background.

## IMP — From the leagues

Specified on 2027-01-02, to be built after the other features (boss): `from-the-leagues.md`, decision ADR-0016.

- **Alpine League:** our next match and the enemy team appear by themselves (boss, 2027-01-01) — CR-0114
- **Prime League:** the copied page of a team gives its name and all members, the copied page of a match gives date, time and the five who play (boss, 2027-01-02) — CR-0114
- Choose the five who play by hand, for teams with more than five players (boss, 2027-01-02) — CR-0114
- Bans and picks of earlier matches from the pages of the Prime League — idea

## ASK — Ask an AI

- "Copy prompt": task, both teams and the form of the answer as one text, for any AI (boss, 2026-12-29) — MVP
- Paste the answer; it stands on a part of its own on Face-off, marked as written by an AI, with the stored results beside each champion — MVP
- Stored on this PC only; no names and no numbers of OP.GG or Lolalytics in the prompt — MVP, built with CR-0051
- **AI section** (boss, 2027-01-01): chats with the own AI in a list with dates, and "Ask AI" on a game, a profile, a team, a match and Face-off, with the numbers and a question already filled in (`notes/2027-01-01-ai-section.md`) — CR-0101
- The AI asks the app for more by itself, such as the matchups of a champion — next

## LOOK — Account lookup

Other people's accounts next to the own ones (boss, 2026-12-28). It can come very late, because OP.GG and League of Graphs already offer a lookup. What this one adds: the same numbers and the same look as for the own accounts, and friends stay stored.

- A page of its own: enter a Riot ID and region, see rank, most played champions, champion pages and recent games of this player — built (CR-0118)
- **Links to OP.GG and League of Graphs** for every player, to open or to copy (boss, 2026-12-28). Wherever there is a link to OP.GG, the live game page of Porofessor stands beside it (boss, 2026-12-31: "whenever adding op.gg link add the porofessor live game too"). The app only opens these pages, it never reads them. They work without any loaded data, so they are the way out when an account is not loaded yet; also useful on the pages Teams and Comparison — built (CR-0047): in the menu of every account box, on the card of a player, and "All at OP.GG" at the open team
- **All accounts of a player** (boss, 2026-12-28): search one name and see the other accounts of the same person. Riot offers no such lookup, and no site was found that has it for ordinary players. What works: anybody in the team adds a further account to a player by hand, with where it is known from, and everybody sees it — built for teams; for a guest it stays on this PC (CR-0118)
  - The app does not guess such links. A guess would be weak (many false hits) and slow (hours per name with one key), and comes close to what Riot's rules forbid: revealing players who cannot be recognised from what is visible ([rules](https://developer.riotgames.com/policies/general))
- **Guest accounts never count in the own numbers.** They are not in the sidebar list of own accounts and not on the overview — built (CR-0118)
- When a guest is added, the app asks: **keep** (friends) or **delete by itself** after some days. The choice can be changed at any time, and the page shows when a guest will be deleted — built (CR-0118)
- Kept guests are updated like own accounts, but after them; the others only on request — built (CR-0118)

**Shares its base with SCOUT:** the enemy team also needs accounts of other people that are loaded in the background. Built there first, the lookup is then mostly one more page.

**Specified** in `guest-accounts.md`, with the preview `design/mockups/guest-accounts.html`. Its three questions are answered with the recommendation until the boss says otherwise: a guest goes 14 days after it was last opened (A-483), the newest 100 games are loaded (A-484), GD@15 comes on a click (A-485).

## GAME — One game in detail

Boss, 2026-12-31: "We also will have at some point to add the details for matches in the last played overview … after we released kinda, since this is a feature which really exists on other sites! So not too much priority."

- A game in the list of the last games opens: both teams with champions, players, score, gold, damage and the rest of the values — after the release

Its second part are the graphs. Boss, 2026-12-30: "game graphs, like gold earned or whatever … basically like in the league client, a big graph, with selectable sections". Everything needed is in the stored matches; the list of values and the ideas are in `notes/2026-12-30-game-graphs.md`. The mockup is `design/mockups/game.html`. Both parts are specified in `game.md` and built with CR-0095, the curves with CR-0096.

- One game opened from a list of games: ten bars for one value, such as gold earned, damage to champions or damage to turrets — CR-0095
- **One value at a time** (boss, 2026-12-30: "very rarely makes sense to select multiple infos"), with a quick switch between the values — CR-0095
- Bars by size or in pairs by lane opponent; total, per minute or share of the team; single players can be left out — CR-0095
- A mark for my own usual value on this champion — CR-0095

The lead over the minutes in gold, XP and CS is the third view. Those of this season are stored with their course (ACC-014), so they need no new request; for an older game one request on a click, as long as Riot still has it (one year).

## REVW — Game review with AI

- Review one finished game from its timeline, with the cost shown first — CR-0101, CR-0111
- Explain a draft suggestion in words; the AI explains the numbers and never makes them up — later
- **The moments that decided a game** (boss, 2027-01-02): a table of where the gold swung most and where the snowball began, with the fight or objective behind each. Made from the minutes and kills that the page of one game has already — built (CR-0119)
- **Drop a replay file** (boss, 2027-01-02): a `.rofl` file opens its game with that table. The file says only how the game ended; the number in its name leads to the minutes at Riot, for a year. Worth it if it brings in scrims, which has to be tried with a real file first: `notes/2027-01-02-replay-files.md` — later

## REAL — Reality check

For fun (boss, 2026-12-29). First meant as the very last feature, then moved up on the same day, because it needs no new data and touches nothing else: "safe and easy, so we squeeze it in, in parallel". The idea: "a summary of estimated play time … whatever makes sense and is a reality check".

- A tab of its own for my own accounts: time played, time spent dead, kills, deaths, pentakills, turrets destroyed, gold collected, and what else is worth a smile — CR-0021, CR-0113
- Worked out **only by a click**, never by itself; the page says when that was, and keeps the numbers until the next click. This last result is the only thing it stores — CR-0021
- Funny texts beside the numbers, for deaths above all, such as "You died 1'204 times. The fountain knows your name." In both languages, several for each number, chosen by its size — CR-0021, CR-0113

What is known today: all of these numbers stand in the matches the app stores anyway, so it costs no question to Riot. They hold only for the ranked games that are loaded, and the page has to say so.

The hours of all years and all modes are not estimated: Riot does not give them, and an estimate would look like a fact (A-124). Specified in `reality-check.md`, built with CR-0021.

## MODE — Normals, ARAM and Arena

At the end of the list (boss, 2026-12-30): "I want to add, at the end, normal and aram and arena overview. Since we have the reality check page now".

- An overview of the own games in normals, ARAM and Arena — CR-0115
- **They never count in the statistics by default** (boss, 2026-12-30): win rates, champion values, matchups and the advice for the draft go on with ranked games only — CR-0115

What is known today: the app loads ranked games only, so these games have to be asked for in addition, one request for each; since CR-0059 "Load normals" does it. Arena has no lanes and more than two teams, so it needs its own numbers, such as the place.

Specified in `other-modes.md` and built as the page "Unranked" (CR-0115). Everything it shows is stored already with "Load normals" or "Get them all" (ACC-017, REAL-012), and the hours of each mode stand in the reality check as well.

## Documentation

A short description of the features and the rules behind them (boss, 2026-12-28). Written once everything for teamplay is ready, so that it describes what is really there.

- **Organised by use cases, not by pages** (boss, 2026-12-29): a short list of what somebody wants to do, each with a few words on how to do it. "Like this everyone knows where and how to begin" — CR-0121
- The maths stands behind it, for those who want to look it up: estimate, win rate to expect in a matchup, how sources are merged, how much own games count, cost of a ban, team comparison and picking — CR-0046
- **Small on purpose**, else nobody reads it: a use case has at most four steps and the symbol of its page; the maths has about one screen per feature with the formula, one worked example, and where the numbers come from — CR-0046, CR-0121
- The formulas are taken from the requirements and ADR-0005, and the examples are the tested ones, so that the text and the app say the same

| Area | I want to … | Begins on |
|---|---|---|
| First steps | connect the app to Riot and add my accounts | Settings |
| First steps | see the same teams and matches as my friends | Settings |
| Solo | counter my lane opponent | Counter pick |
| Solo | pick first without getting countered | Blind pick |
| Solo | know who I am playing with and against | Live game |
| Solo | see my best champions | Profile |
| Solo | find out against whom I lose | Strengths |
| Solo | know what to work on | Strengths |
| Solo | see why I lost a game | Profile |
| Solo | find out what is missing in my pool | Champion pool |
| Solo | see all my accounts together | Profile |
| Solo | look up a friend | Guests |
| Team | enter our team or an enemy team | Teams |
| Team | prepare the next match | Face-off |
| Team | know what every player can play | Face-off |
| Team | see how a team plays in tournaments | Face-off |
| Team | find champions that go together | Synergies |
| Team | get help in the draft | Matches |
| Team | go through a match afterwards | Matches |

"Counter my lane opponent", "see my best champions", "get an overview", "analyse the next match" and "live help" are the examples of the boss; the others were added when the list was written, 2027-01-02, and checked against the app.

**Inside the app** (boss, 2026-12-31): "The docs we create should be integrated into the app itself. I really like to have an overview how counters are calculated for example. Well structured, not bloated, but still with detail." Notes: `notes/2026-12-31-docs-in-the-app.md`.

- **How it is calculated** comes early, because the five want to improve the numbers together: one short page per topic (counters, blind picks, bans, pick advice, champion pool) with the formula, one worked example, the fixed numbers in it and how sure each of them is — CR-0046
- The fixed numbers can be changed there, the same ones for everybody with the shared database — later
- **"About" and "Docs"** (boss, 2027-01-01): what the app is for; then one page with tutorials (Riot key, own AI, storage, backup, shared team) and the maths — CR-0080
- The use cases come at the very end, as the first topic of "Docs", where each one has a button that opens the right page, and the numbers link to their maths — CR-0121

## Champion labels

What each champion can do (crowd control, engage, front line, poke, enchanter, late game and so on) is worked out from Riot's data. The boss, 2026-12-31: "Ideally in its proper page, for labelling it in the app! Everyone can edit the list and it is just stored in the central db later."

- A page where the labels of every champion are seen and changed; what was changed by hand stays, also after a new patch — next, with the synergies
- The same labels for all five — with the shared database

## Synergies

Notes: `notes/2026-12-31-synergies.md`, and what holds in the numbers in `notes/2026-12-31-synergies-tested.md`. The clickable preview is `design/mockups/synergies.html`; sent to the boss on 2026-12-31 ("Synergies are fine for now"). Requirements: `synergies.md`, draft. Decided on 2026-12-31: a section of its own beside Teams and Matches, not a tab of the comparison

- Champions that go well together, and pairs that answer other pairs: always a minimum number of them, with a mark how sure each is
- Labels that go together and labels that answer other labels, also one that needs two
- Who played together in solo and flex, with the win rate of each player and of each duo
- What a team of champions has and what it lacks, and what the last pick should add; part of the matches as well, for our picks and for what the enemies may still take

## Ideas parking lot

- **When do I win:** win rate by weekday and time, and after losses in a row (not chosen for the plan, 2026-12-27)
- Match dates and availability for the team, probably through Discord events
- Ready-made champion combinations saved by the team
- Clash history of the team (its tournament games: SCOUT-063, CR-0120)

## Dropped

- 2026-12-27 — **Discord as storage:** technically poor and unsafe (ADR-0004)
- 2026-12-27 — **Reading the game itself out of replay files (.rofl):** closed format that changes with every patch, and Riot does not allow to take it apart; the timeline from Riot has what a review needs (ADR-0005). The file as a way to find a game is under REVW
- 2026-12-27 — **Own statistics crawler, neural network:** very high effort for about one point more accuracy (ADR-0005)
