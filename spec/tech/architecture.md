# Architecture

The current technical truth of the app. All decisions below are accepted (2026-12-27).

## At a glance

| Question | Answer | ADR |
|---|---|---|
| What is it? | A Windows desktop app. In v1 there is no server and no website | [0001](decisions/ADR-0001-desktop-app.md) |
| Language | TypeScript for everything: app, maths, later the server | [0002](decisions/ADR-0002-stack.md) |
| Main packages | Electron (window), React (screens), Vite (build), Drizzle (database layer), i18next (texts), Vitest and Playwright (tests) | 0002 |
| Database | SQLite, one file on the PC, reached only through a data layer | 0002 |
| Where does data come from? | Riot (own matches, mastery, ranks, live game), OP.GG and Lolalytics (counters), Data Dragon (champion names and pictures) | [0003](decisions/ADR-0003-data-sources.md) |
| Team server (v2) | Cloudflare Workers with D1, free plan, deployed from GitHub. Discord only for login and invites | [0004](decisions/ADR-0004-team-server.md) |
| Recommendations | Plain maths; AI only explains, from v3 | [0005](decisions/ADR-0005-recommendations.md) |
| Other people's data | Same database, marked as not own; deleted 14 days after the match day | [0006](decisions/ADR-0006-other-teams-data.md) |
| Value of a ban | Share of the games × how much better they are on it, compared with our answers | [0007](decisions/ADR-0007-ban-value.md) |
| Running cost | 0 for v1 and v2; v3 a few cents per AI review | 0004, 0005 |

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
  subgraph NET["Team server (v2)"]
    API["Small API<br/>Cloudflare Workers"] <--> D1[("D1, SQLite")]
  end
  CORE <-. "matches and ratings of the team" .-> API
  API -. "login, invites" .-> DISC["Discord"]
```

The app has two halves. The **screens** only show things and never talk to the internet or the database. The **core** fetches, stores and calculates. They talk through a small fixed list of calls. In v2 the core gets one more partner, the team server. The screens do not notice.

## Parts of the code

One package with clear folders; it is split only when the team server arrives.

| Folder | Job | May use |
|---|---|---|
| `src/core/` | Maths and rules, no internet and no database. The team server reuses it | nothing else |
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
| `mastery` | Points per account and champion | yes |
| `pool_entry` | Champion, role, status, own rating, goal, note | yes, shared in v2 |
| `matchup_note` | Own champion, opponent, mark, note | yes, private |
| `matchup_stat` | Source, champion, role, opponent, games, edge in points | no |
| `champion_stat` | Role, champion, games and wins over everybody | no |
| `public_load` | Source, champion, role, patch, games, when loaded and when last asked | no |
| `synergy_stat` | Source, patch, two champions with roles, games, wins | no |
| `champion` | Name, picture, tags per patch | no |
| `sync_job` | Matches that still have to be fetched, with the number of failed tries | no |

**Riot's player IDs depend on the key.** Riot wrote in 2018 that they are "unique per API Key holder", and the community documentation says that IDs from a development key do not work with another key. Current Riot pages do not mention it. So the app treats them as temporary: own rows are linked to `account` when a match is stored, and after a key change every account is looked up again by its Riot ID (SET-004). The apps of the team mates have no key, so accounts are matched on the team server by Riot ID as well.

### How data is shared in v2

A desktop app can share data like any other app: it talks to a small server on the internet. Your own database stays on your PC, and only a small copy of what you share goes out.

1. You sign in with Discord and join a team through an invite link.
2. One app, the one of the boss, loads the matches of all team members from Riot and puts them on the team server. Every app sends what its own player enters: champion pool, own rating, learning goals.
3. The apps of the whole team fetch what is new when they open and on refresh. During a draft they ask every few seconds.
4. Each app keeps the last team data locally, so it can still be read without internet.

| Stays on your PC | Goes to the team server |
|---|---|
| Notes, settings, the Riot key, public counter numbers | Matches of the team members, champion pool, own rating, learning goals, name and role; draft and opponents of the team |

Everyone can only change their own rows, and a match never changes, so there are no conflicts. The draft is the one thing several people edit; there the last change counts. Leaving a team deletes the copy. Every teammate needs the app installed, but no Riot key: their matches come from the server (ADR-0004, revised on 2026-12-28). The team data is as new as the last time the loading app was online, and the pages say when that was.

**Without a server**, the export file from v1 could be sent around in Discord and imported by hand. That works as a stopgap, but the data is outdated as soon as someone plays.

### Changing the database later

Only `src/data/` knows SQL. It offers functions such as "matches for these accounts and this period", and all of them are asynchronous, also where SQLite would not need it. Moving to PostgreSQL means new table definitions, new migrations and a data copy; screens, maths and sources stay as they are. Rules that keep this cheap: no SQLite-only functions outside `src/data/`, no transactions that wait for something outside the database, UUIDs instead of counters.

## Files on the PC

In `%APPDATA%\League Team Planner`: `planner.sqlite` (all data) and `riot-key.bin` (the key, encrypted by Windows for this user). The key has its own file so that it never gets into the data file, a copy or an export. The champion pictures are in `pictures`. The player can keep the data file and the pictures in another folder (SET-009); `storage.json` then says where, and the key stays here, because Windows encrypts it with a secret in this folder. Moving copies, compares every file, notes the new folder and only then deletes the old files (SET-010). An existing data file is first opened read-only and checked; only then may the app write to it (SET-008).

## Update queue

- Riot allows a development or personal key 20 requests per second and 100 per 2 minutes, counted per server address. The queue keeps to that and to what Riot answers in its headers, and keeps a part free for what is more important (A-25).
- **As few requests as possible:** one list request covers up to 100 ranked games (`type=ranked`), a stored match is never fetched again, and an update with nothing new asks for one list and the rank per account. A match itself always costs one request; Riot offers no way to fetch several at once.
- A first load of 1,000 matches takes about 20 minutes, about 40 with timelines. The newest matches come first and the app is usable meanwhile.
- The gold difference at 15 minutes needs the timeline, a second request per game. Order: lists and ranks, then matches, then timelines of the current season, each newest first (A-31).
- Queue state is stored, so closing the app loses nothing. The list of an account is stored in one step, so it is either complete or asked for again.

**What Riot answers** ([portal](https://developer.riotgames.com/docs/portal), checked 2026-12-27): 401 no key, 403 invalid key, 429 too many requests with the waiting time in `Retry-After`. In a test on the same day an unknown key was answered with 401, so both mean "rejected". A 429 can also come from a single service.

**Counted queues** ([Riot's list](https://static.developer.riotgames.com/docs/lol/queues.json)): 420 solo and 440 flex. Everything else does not count (A-02).

**Addresses:** matches and Riot IDs come from a regional address (`europe` for EUW), ranks from the address of the server (`euw1`). The mapping of all servers and the fields of all answers follow the [community description of the Riot API](https://github.com/MingweiSamuel/riotapi-schema), which is generated daily from Riot's portal.

The status service is used to test a key; confirmed with a real key on 2026-12-27. Accounts, match lists, matches, ranks and timelines load with a real key too (boss, 2026-12-27).

**Still to check with a real key:** whether `type=ranked` lists exactly solo and flex games, whether an expired key answers 403, how far back matches and timelines go (the community documentation says two years and one year), and the change from a development to a personal key.

## Topics

| Topic | Choice | ADR |
|---|---|---|
| App framework | Electron, React, TypeScript | 0001, 0002 |
| Backend & data | v1 none; SQLite with Drizzle. v2 Cloudflare Workers with D1 | 0002, 0004 |
| Auth | v1 none; v2 Discord login | 0004 |
| Realtime & push | None in v1. In v2 the draft asks the server every few seconds; no push | 0004 |
| i18n | i18next, English source, German prepared | 0002 |
| Testing | Vitest for logic and data, Playwright for the running app | 0002 |
| Hosting & environments | v1 none; code and installer on GitHub | 0001, 0004 |

## Approved libraries

| Library | Purpose | Approved on | Via |
|---|---|---|---|
| Electron | App window | 2026-12-27 | ADR-0001 |
| TypeScript, React, Vite | Language, screens, build | 2026-12-27 | ADR-0002 |
| Drizzle, better-sqlite3 | Database layer, SQLite driver | 2026-12-27 | ADR-0002 |
| Zod | Checks answers of outside sources | 2026-12-27 | ADR-0002 |
| i18next, react-i18next | Texts | 2026-12-27 | ADR-0002 |
| Vitest, Playwright | Tests | 2026-12-27 | ADR-0002 |
| electron-builder | Installer | 2026-12-27 | ADR-0002 |
| Companions of the above: React plugin for Vite, drizzle-kit, type definitions | Build, migrations, type check | 2026-12-27 | ADR-0002, reported to the boss |
| IBM Plex Sans and Mono from Fontsource | Fonts, bundled | 2026-12-27 | `design/tokens.md`, reported to the boss |

## Risks

| Risk | Handling |
|---|---|
| **Riot approves the key late.** Riot wrote in December 2026 of a four-digit backlog and waits of over 12 months for some, but also of several hundred personal keys approved within days | Apply now. Until then a development key works; it has to be renewed every 24 hours. The app makes renewing a ten-second job |
| **Riot changes its interface in 2027** (new client "New Dawn", new policies, changed endpoints for personal keys) | Every source sits behind an adapter; matches are stored for good |
| **Lolalytics changes its page or blocks us** | OP.GG alone still covers the lane matchup; the page says which sources are included |
| **OP.GG allows no app use.** Its site terms forbid automated scripts, but it publishes this interface officially | Ask OP.GG; show logo and link; low volume. Without it: Lolalytics, own record and own marks |
| **Tournament games are missing.** Custom games are not available with a personal key | Champion pools come from ranked games; tournament results can be noted by hand |
| **Windows warns about an unknown publisher** | Acceptable among friends; a certificate costs about 10 dollars a month |
