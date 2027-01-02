# Architecture

The current technical truth of the app. All decisions below are accepted.

## At a glance

| Question | Answer | ADR |
|---|---|---|
| What is it? | A Windows desktop app. In v1 there is no server and no website | [0001](decisions/ADR-0001-desktop-app.md) |
| Language | TypeScript for everything | [0002](decisions/ADR-0002-stack.md) |
| Main packages | Electron (window), React (screens), Vite (build), Drizzle (database layer), i18next (texts), Vitest and Playwright (tests) | 0002 |
| Database | SQLite, one file on the PC, reached only through a data layer | 0002 |
| Where does data come from? | Riot (own matches, mastery, ranks, live game), OP.GG and Lolalytics (counters, synergies, strongest of the patch, past ranks), metabot.gg (lead in the lane at 15 minutes), Data Dragon (champion names and pictures), Community Dragon (what a champion can do). Later also the public pages of the Alpine League, and pages of the Prime League that somebody pastes | [0003](decisions/ADR-0003-data-sources.md), [0011](decisions/ADR-0011-lane-counters.md), [0016](decisions/ADR-0016-league-pages.md) |
| Shared data (v2, being built) | One online database, Neon (PostgreSQL), free plan. Every app reaches it directly; there is no own server. Each person gets an activation code, which holds a limited login of their own; nothing about the database is in the program | [0008](decisions/ADR-0008-shared-database.md), [0015](decisions/ADR-0015-activation-codes.md) |
| Own AI | The player may connect an own one with address and key; plain web requests, only on a click | [0012](decisions/ADR-0012-own-ai-connection.md) |
| How does it get to others? | One unsigned installer, and updates from the releases on GitHub | [0013](decisions/ADR-0013-installer-and-updates.md) |
| Recommendations | Plain maths, checked against real matches; AI only explains, from v3 | [0005](decisions/ADR-0005-recommendations.md), [0010](decisions/ADR-0010-checked-formula.md) |
| Other people's data | Same database, marked as not own; archived 14 days after the match day | [0006](decisions/ADR-0006-other-teams-data.md) |
| Value of a ban | Share of the games × how much better they are on it, compared with our answers | [0007](decisions/ADR-0007-ban-value.md) |
| Running cost | 0 for v1 and v2; v3 a few cents per AI review | 0005, 0008 |

## Overview

```mermaid
flowchart LR
  subgraph PC["Your PC (v1)"]
    UI["Screens<br/>React"] <--> CORE["App core<br/>update, maths, data layer"]
    CORE <--> DB[("SQLite file")]
  end
  CORE --> RIOT["Riot API<br/>matches, ranks, live game"]
  CORE --> STATS["OP.GG and Lolalytics<br/>counters"]
  CORE --> DD["Data Dragon<br/>champions, pictures"]
  CORE --> CD["Community Dragon<br/>abilities, for patches newer<br/>than the list in the app"]
  SHARED[("Shared database (v2)<br/>Neon, PostgreSQL")]
  CORE <-. "matches, ratings, update requests" .-> SHARED
  MATES["Apps of the team mates"] <-.-> SHARED
```

The app has two halves. The **screens** only show things and never talk to the internet or the database. The **core** fetches, stores and calculates. They talk through a small fixed list of calls. In v2 the core gets one more partner, the shared database. The screens do not notice.

## Parts of the code

One package with clear folders.

| Folder | Job | May use |
|---|---|---|
| `src/core/` | Maths and rules, no internet and no database | nothing else |
| `src/sources/` | One adapter per outside source, all behind the same interface | `core` |
| `src/data/` | Tables, migrations, and the only code that knows SQL | `core` |
| `src/main/` | Electron side: window, update queue, key storage, calls for the screens | all above |
| `src/ui/` | Screens, texts, charts | `core` types, calls to `main` |

## Data model

Every row has a UUID and `updated_at`, so that sharing in v2 needs no rebuild.

| Table | Content | Personal? |
|---|---|---|
| `account` | Riot ID, region, Riot's player ID (PUUID, empty after a key change), rank, order, selected, removed, last update | yes |
| `match`, `match_player` | One row per match, ten rows for its players, with the values the statistics need; own rows link to `account` | yes |
| `match_raw` | Compressed original answer from Riot, so new statistics need no new download | yes |
| `match_course` | Gold, CS, experience and level of all ten players per minute (A-34), with the number of failed tries | yes |
| `match_measure` | The numbers behind the twelve measures of the page "Strengths", with the objectives of the own team (STAT-047), for every player who has one lane opponent, and who that is (STAT-040). Its key is the match and the number of the player, so that a match lies in one place of the file | yes |
| `match_kills` | Who died before 15:00, where and to whom, whether the player asked for the kills of an older match, and these kills themselves (STAT-044) | yes |
| `reality` | The last result of the reality check as one row: when, from how many games, and its sums (REAL-001) | yes |
| `mastery` | Points per account and champion | yes |
| `pool_entry` | Champion, role, status, own rating, goal, note | yes, shared in v2 |
| `matchup_note` | Own champion, opponent, mark, note | yes, private |
| `matchup_stat` | Source, champion, role, opponent, games, edge in points | no |
| `champion_stat` | Role, champion, games and wins over everybody | no |
| `public_load` | Source, champion, role, patch, games, when loaded and when last asked | no |
| `synergy_stat` | Source, patch, two champions with roles, games, wins | no |
| `synergy_load` | Champion, role, role of the partners, when last asked and answered, patch | no |
| `answer_rule` | Own label rules, and which of the app's rules were removed | yes, shared in v2 |
| `team_check` | Which checks of a team are switched off | yes |
| `champion` | Name, picture, tags per patch | no |
| `sync_job` | Matches that still have to be fetched, with the number of failed tries | no |
| `rank_seen` | Per account, queue and season: the highest and the last rank seen, with their days, the games behind the last one (STAT-033) | yes |
| `ai_analysis` | What an AI wrote about two teams, as pasted and checked, at most five per pair; goes with its team (ASK-005) | yes, stays on the PC |
| `ai_chat`, `ai_message` | Chats with the own AI: what a chat is about, the text before its first question, and its questions and answers with model and tokens (ASK-012) | yes, stays on the PC |
| `ai_ask` | One row: which questions are ticked and the own one, for the next prompt (ASK-002) | yes, stays on the PC |

**Riot's player IDs depend on the key.** Riot wrote in 2018 that they are "unique per API Key holder", and the community documentation says that IDs from a development key do not work with another key. Current Riot pages do not mention it. So the app treats them as temporary: own rows are linked to `account` when a match is stored, and after a key change every account is looked up again by its Riot ID (SET-004). The apps of the team mates have no key, so accounts are matched on the team server by Riot ID as well.

### How data is shared in v2

The apps of the team share one online database. It is a cache: every app reads it by itself, keeps a local copy of what it uses, and does all the maths (ADR-0008).

1. The boss has opened the database. Each person enters an activation code once, which can read, add and change, but not delete (ADR-0015).
2. An app with a Riot key loads matches from Riot and puts them into the database. The others read them there. More than one app may load; the same match is stored once.
3. An account that is missing or outdated becomes an update request in the database. An app with a key loads the open requests, and asks its player first only when it takes longer (TEAM-006).
4. Every app sends what its own player enters: champion pool, own rating, learning goals.
5. Everything has the version of its format and the time it was loaded. Nothing is deleted while there is room.

| Stays on your PC | Goes to the shared database |
|---|---|
| Notes, settings, the Riot key, Riot's complete answers, public counter numbers | What the app uses of each match, champion pool, own rating, learning goals, name and role; draft and opponents of the team |

Everyone can only change their own rows, and a match never changes, so there are no conflicts. The draft is the one thing several people edit; there the last change counts. Every team mate needs the app installed, but no Riot key. The team data is as new as the last time an app with a key loaded it, and the pages say when that was.

**Without the shared database**, the export file from v1 could be sent around in Discord and imported by hand. That works as a stopgap, but the data is outdated as soon as someone plays.

### Changing the database later

Only `src/data/` knows SQL. It offers functions such as "matches for these accounts and this period", and all of them are asynchronous, also where SQLite would not need it. Moving to PostgreSQL means new table definitions, new migrations and a data copy; screens, maths and sources stay as they are. Rules that keep this cheap: no SQLite-only functions outside `src/data/`, no transactions that wait for something outside the database, UUIDs instead of counters.

## Files on the PC

In `%APPDATA%\League Team Planner`: `planner.sqlite` (all data) and `riot-key.bin` (the key, encrypted by Windows for this user). The key has its own file so that it never gets into the data file, a copy or an export. The champion pictures are in `pictures`. The player can keep the data file and the pictures in another folder (SET-009); `storage.json` then says where, and the key stays here, because Windows encrypts it with a secret in this folder. Moving copies, compares every file, notes the new folder and only then deletes the old files (SET-010). An existing data file is first opened read-only and checked; only then may the app write to it (SET-008).

## Update queue

- Riot allows a development or personal key 20 requests per second and 100 per 2 minutes, counted per server address. The queue keeps to that and to what Riot answers in its headers, and keeps a part free for what is more important (A-25).
- **As few requests as possible:** one list request covers up to 100 ranked games (`type=ranked`), a stored match is never fetched again, and an update with nothing new asks for one list and the rank per account. The games with a tournament code (`type=tourney`) need one more list per account, asked once a day and by the Update button (A-170). A match itself always costs one request; Riot offers no way to fetch several at once.
- A first load of 1,000 matches takes about 20 minutes, about 40 with timelines. The newest matches come first and the app is usable meanwhile.
- The gold difference at 15 minutes needs the timeline, a second request per game. Order: lists and ranks, then matches, then timelines of the current season, each newest first (A-31).
- Queue state is stored, so closing the app loses nothing. The list of an account is stored in one step, so it is either complete or asked for again.

**What Riot answers** ([portal](https://developer.riotgames.com/docs/portal), checked 2026-12-27): 401 no key, 403 invalid key, 429 too many requests with the waiting time in `Retry-After`. In a test on the same day an unknown key was answered with 401, so both mean "rejected". A 429 can also come from a single service.

**Counted queues** ([Riot's list](https://static.developer.riotgames.com/docs/lol/queues.json)): 420 solo, 440 flex, 710 Ranked 5s (ranks: `RANKED_PREMADE_5x5`), and every game with a tournament code except Clash (700, 720). Everything else does not count (A-02). `type=ranked` lists 420, 440 and 710 (checked on 2026-12-31 in stored data: 35 matches of queue 710 among 4,103 listed this way); a game without a tournament code has an empty one.

**Addresses:** matches and Riot IDs come from a regional address (`europe` for EUW), ranks from the address of the server (`euw1`). The mapping of all servers and the fields of all answers follow the [community description of the Riot API](https://github.com/MingweiSamuel/riotapi-schema), which is generated daily from Riot's portal.

The status service is used to test a key; confirmed with a real key on 2026-12-27. Accounts, match lists, matches, ranks and timelines load with a real key too (boss, 2026-12-27).

**Games with a tournament code** are listed with `type=tourney`, and can be read like every other match (tested with a development key on 2026-12-28; the newest had queue 3130, a tournament code and ten players). That their bans and roles are filled in as in ranked games is not verified; without them only the result and the picks are taken. A game that Riot lists but does not deliver holds back the later ones for two looks, so that the numbers of the games stay right (MATCH-011.S6).

**Still to check with a real key:** whether an expired key answers 403, how far back matches and timelines go (the community documentation says two years and one year), and the change from a development to a personal key.

## Topics

| Topic | Choice | ADR |
|---|---|---|
| App framework | Electron, React, TypeScript | 0001, 0002 |
| Backend & data | v1 none; SQLite with Drizzle. v2 also Neon, reached directly | 0002, 0008 |
| Auth | v1 none; v2 one limited login for all, which comes with the installed app | 0008, 0014 |
| Realtime & push | None in v1. v2: open until the draft is specified; no push | 0008 |
| i18n | i18next, English source, German prepared | 0002 |
| Testing | Vitest for logic and data, Playwright for the running app | 0002 |
| Hosting & environments | v1 none; code, installer and updates on GitHub. v2 Neon, account of the boss, held at the smallest size (0.25) so that the free hours last | 0001, 0008, 0013 |

## Approved libraries

| Library | Purpose | Approved on | Via |
|---|---|---|---|
| Electron | App window | 2026-12-27 | ADR-0001 |
| TypeScript, React, Vite | Language, screens, build | 2026-12-27 | ADR-0002 |
| Drizzle, better-sqlite3 | Database layer, SQLite driver | 2026-12-27 | ADR-0002 |
| Zod | Checks answers of outside sources | 2026-12-27 | ADR-0002 |
| i18next, react-i18next | Texts | 2026-12-27 | ADR-0002 |
| Vitest, Playwright | Tests | 2026-12-27 | ADR-0002 |
| electron-builder | Installer | 2026-12-27 | ADR-0002, ADR-0013 |
| electron-updater | Looks for a new version and installs it | 2026-12-31 | ADR-0013 |
| @neondatabase/serverless | Reaches the shared database over an encrypted web socket, because setting up its tables needs a transaction | 2026-12-31 | The boss, 2026-12-31 (ADR-0008, ADR-0015) |
| @electric-sql/pglite | PostgreSQL inside a test, so that tables, rights and triggers of the shared database are tested without internet; only for tests, never in the app. Version 0.5, which is PostgreSQL 18 like Neon | 2027-01-01 | The boss, 2027-01-01: "sure use pglite" |
| Companions of the above: React plugin for Vite, drizzle-kit, type definitions | Build, migrations, type check | 2026-12-27 | ADR-0002, reported to the boss |
| IBM Plex Sans and Mono from Fontsource | Fonts, bundled | 2026-12-27 | `design/tokens.md`, reported to the boss |

## Risks

| Risk | Handling |
|---|---|
| **Riot approves the key late.** Riot wrote in December 2026 of a four-digit backlog and waits of over 12 months for some, but also of several hundred personal keys approved within days | Apply now. Until then a development key works; it has to be renewed every 24 hours. The app makes renewing a ten-second job |
| **Riot changes its interface in 2027** (new client "New Dawn", new policies, changed endpoints for personal keys) | Every source sits behind an adapter; matches are stored for good |
| **Lolalytics changes its page or blocks us** | OP.GG alone still covers the lane matchup; the page says which sources are included |
| **OP.GG allows no app use.** Its site terms forbid automated scripts, but it publishes this interface officially | Its help page does not prohibit it in general (2027-01-01, ADR-0003): name the source, few requests, nothing commercial. Without it: Lolalytics, own record and own marks |
| **Tournament games go missing again.** Custom games are not available, those with a tournament code are (tested on 2026-12-28), although players reported otherwise since April 2026 | Champion pools come from ranked games; the results of a match can always be entered by hand |
| **Windows warns about an unknown publisher** | Acceptable among friends; a certificate costs about 10 dollars a month |
