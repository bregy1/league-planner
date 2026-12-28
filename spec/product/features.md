# Feature map — League Team Planner

| Prefix | Area | Purpose | Release | Priority | Spec |
|---|---|---|---|---|---|
| SET | Setup and settings | Key, language, backup, app window | v1 | MVP | implemented |
| ACC | Accounts and update | Own accounts, fetching and storing matches, whose data is shown | v1 | MVP | implemented |
| STAT | Overview and graphs | Combined statistics with filters | v1 | MVP | implemented |
| POOL | Champion pool | Estimate, own rating, learning plan | v1 | MVP | not started |
| CNTR | Matchups and counters | Merged counters, own marks and notes, what to play, what to ban | v1 | MVP | not started |
| LIVE | Live game | Who am I playing with and against | v1 | MVP | not started |
| TEAM | Teams | Create, invite, share champion pools | v2 | later | not started |
| DRAFT | Draft helper | Who can play what, best picks against a whole team | v2 | later | not started |
| SCOUT | Scouting | Look up opposing players before a match | v2 | later | not started |
| REVW | Game review with AI | Explain a finished game, explain draft suggestions | v3 | later | not started |

"Implemented" covers the requirements written so far. SET gets more of them in slice 7 (see Build order).

## Release cut

**v1 is useful alone.** It needs no server, no team and no AI. It delivers the north star (all accounts in one picture) with its first two slices.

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
| 5 | Matchups from OP.GG and Lolalytics, marks, notes, "what do I play?", bans | use it in champion select |
| 6 | Live game | see who you play against |
| 7 | Installer, update from GitHub, backup, database folder, German, polish | give it to a friend for a try |
| 8+ | v2: team server and login, teams, draft, scouting | draft together |

## SET — Setup and settings

- Enter and check the Riot key; clear message when it has expired — MVP
- Language, folder of the database, export and import of all own data as one file — MVP
- State of every outside source (last success, last error) — MVP

## ACC — Accounts and update

- Add an account by Riot ID and region, remove it, put it in order — MVP
- Tick accounts on and off; click a name to see only that one; the choice stays when changing pages — MVP
- Update on start and by button; first load newest first, continues after a restart — MVP
- Matches are stored for good, because Riot only keeps them for a limited time — MVP

## STAT — Overview and graphs

- Win rate, KDA, CS per minute, gold against the lane opponent at 15 minutes, vision, for the selected accounts together — MVP
- Trend over the last 20 games for win rate, KDA, CS, gold difference or vision — MVP
- One breakdown table, grouped by champion, role, opponent, account or queue; every column can be sorted — MVP
- Recent games — MVP
- Filters for period, queue and role. Each page shows only the ones that help there, and never applies a filter it does not show — MVP

## POOL — Champion pool

- Champions already played are loaded with games, mastery and estimate — MVP
- Estimate with likely range, compared with the player's own average (ADR-0005) — MVP
- Own rating from 1 to 5, and a plain sentence where it disagrees with the results — MVP
- Status per champion: main, playing, learning, wish, parked — MVP
- Learning plan: goal in games, progress, short note — MVP

## CNTR — Matchups and counters

- For one own champion: all opponents of the role, hardest first, merged from the sources, with the single sources visible — MVP
- Own record against each opponent — MVP
- Own mark (hard or easy) and a note per matchup — MVP
- "They picked this. What do I play?": own pool ranked by matchup and by how well I play each champion — MVP
- "What should I ban?": how hard a champion is for my pool, times how often I meet it — MVP

## LIVE — Live game

- Find out which own account is in a game — MVP
- Both teams by lane with rank, champion mastery and lane matchup — MVP
- Own note and record for the lane opponent — MVP
- Works from the game itself if Riot's service does not answer (champions only, no ranks) — later

## TEAM — Teams

- Sign in with Discord — later
- Create a team, invite by link, leave, remove a member — later
- Choose what to share; default: champion pool, estimate, own rating; notes stay private — later
- Post a team overview into a Discord channel — idea

## DRAFT — Draft helper

- Who can play what, by player and role — later
- Enter enemy and own picks; best champions for an open role out of that player's pool, against all five enemies — later
- Every suggestion shows its parts (lane, other enemies, own team, player) and "good into 3 of 5" — later
- Plain warnings: only magic damage, no front line, champion hardly played — later
- Champions used in earlier games of a series are blocked (fearless draft) — later

## SCOUT — Scouting

- Look up any player: rank, most played champions, recent games — later
- Collect five opponents for a match and see likely picks and useful bans — later

## REVW — Game review with AI

- Review one finished game from its timeline, with the cost shown first — later
- Explain a draft suggestion in words; the AI explains the numbers and never makes them up — later

## Ideas parking lot

- **When do I win:** win rate by weekday and time, and after losses in a row (not chosen for the plan, 2026-12-27)
- Match dates and availability for the team, probably through Discord events
- Ready-made champion combinations saved by the team
- Clash and tournament history of the team

## Dropped

- 2026-12-27 — **Discord as storage:** technically poor and unsafe (ADR-0004)
- 2026-12-27 — **Reading replay files (.rofl):** closed format that changes with every patch; the timeline from Riot has what a review needs (ADR-0005)
- 2026-12-27 — **Own statistics crawler, neural network:** very high effort for about one point more accuracy (ADR-0005)
