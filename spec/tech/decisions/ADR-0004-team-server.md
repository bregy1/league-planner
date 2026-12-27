# ADR-0004 Team data on a small free server, Discord for login

- **Status:** accepted · **Date:** 2026-12-27
- **Decided by:** the boss · **Prepared by:** Claude, with a research agent
- **Affected spec IDs:** TEAM, DRAFT, SCOUT
- **Supersedes:** — · **Superseded by:** —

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
