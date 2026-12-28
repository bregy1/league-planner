# ADR-0004 Team data on a small free server, Discord for login

- **Status:** superseded by ADR-0008 · **Date:** 2026-12-27 · **Revised:** 2026-12-28, see the end
- **Decided by:** the boss · **Prepared by:** Claude, with a research agent
- **Affected spec IDs:** TEAM, DRAFT, SCOUT
- **Supersedes:** — · **Superseded by:** ADR-0008

## Context

In v2, 5 to 10 friends share champion pools. The boss asked whether Discord can be the central storage and otherwise wants a free hobby server with easy GitHub deployment.

## Can Discord store our data?

No, not sensibly.

| Way | Problem |
|---|---|
| Bot writes data into messages | 2,000 characters per message, no search. The bot's password would have to be in every friend's app and gives full control over the bot |
| Webhook | Anyone with the address can change or delete everything |
| Data on roles | 5 fields of 100 characters |
| Discord Activity | Is a hosted website inside Discord and has no storage |
| Discord Social SDK | Lobbies disappear after at most 7 idle days |

What Discord does well: **login** without passwords, and **posting** a link or a summary into the team channel.

## Options for the server

| Driver | A) Cloudflare Workers + D1 | B) Railway | C) Supabase |
|---|---|---|---|
| Free limits | 100,000 requests a day, 5 million rows read a day, 500 MB per database | 5 dollars of usage a month | 500 MB |
| Goes to sleep | No pause documented | Yes, first request is slow | Pauses after one idle week |
| Database | SQLite, same as the app | SQLite file | PostgreSQL |
| Deploy from GitHub | Yes | Yes | Partly |

**Recommendation (Claude):** A. Same database type as in the app, no sleeping, limits far above what ten people need. Reversal cost: low, the server is small and only holds copies of shared data.
**Not verified:** whether Cloudflare asks for a credit card at sign-up.

## Decision

A, accepted by the boss on 2026-12-27. How sharing works is described in `../architecture.md`.

## Consequences

- The app stays the owner of a player's data. It uploads a copy of what the player shares; every player writes only their own rows, so there are no conflicts to solve.
- The server also keeps the Riot key and passes on requests from friends. All share one limit of 100 requests in 2 minutes, so first loads are queued.
- If the server is gone, every app still works alone.
- **Sources (checked 2026-12-27):** [D1 limits](https://developers.cloudflare.com/d1/platform/pricing/), [Workers limits](https://developers.cloudflare.com/workers/platform/limits/), [Railway plans](https://docs.railway.com/reference/pricing/plans), [Supabase pricing](https://supabase.com/pricing), [Discord login](https://docs.discord.com/developers/topics/oauth2), [Discord messages](https://docs.discord.com/developers/resources/message.md), [Discord lobbies](https://docs.discord.com/developers/discord-social-sdk/development-guides/managing-lobbies.md)

## Revision of 2026-12-28: one app loads, everybody reads

Decided by the boss. The team is five people; four friends get the program.

- The app of the boss loads the matches of **all** team members from Riot with the boss's key, whenever it is online, and again on the match day. It puts them on the server.
- The apps of the friends get them only from the server. They need no Riot key.
- Public counter numbers (OP.GG, Lolalytics) are still loaded by each app itself.

This replaces two points above: the server passes no requests on to Riot and holds no Riot key, and it stores the matches of the team, not only what each player shares. What a player enters, such as the own rating and the learning goals, is still written by the app of that player.

**What follows from it**

- The team data is as new as the last time the boss's app was online. Every page that uses it has to say when that was.
- **Size, estimated:** the real data file has 1,233 matches in 22 MB, so about 18 KB each. Five players with 1,200 matches are about 110 MB; the free plan allows 500 MB per database.
- **One row per match.** The free plan allows 100,000 written rows a day, and every index counts as one more. With one row per match the first upload has about 6,000; split up as in the app it would have more than ten times as many.
- **First load, estimated:** about 40 minutes for 1,000 matches with timelines, so two to three hours for four friends, once and in the background.
- With the personal key the server could load by itself later. That is a new decision.

**Open until TEAM is specified:** whether a friend with an own key may load as well, for a match day on which the boss's PC is off (proposed: yes); whether private notes are shared (proposed: no, everything else is).

**Sources (checked 2026-12-28):** [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/), [D1 limits](https://developers.cloudflare.com/d1/platform/limits/), [Riot's kinds of keys](https://developer.riotgames.com/docs/portal). The pages of Cloudflare do not say whether a credit card is needed. Riot's page describes a personal key as one for a small private community and does not mention servers; a development key is for prototypes and stops after 24 hours.
