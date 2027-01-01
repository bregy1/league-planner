# ADR-0008 Shared online database, reached by every app directly

- **Status:** accepted · **Date:** 2026-12-28
- **Decided by:** the boss · **Prepared by:** Claude, consulted: architect-reviewer
- **Affected spec IDs:** TEAM, LOOK, DRAFT, SCOUT-009, NFR-PRIV-001, NFR-SEC-001
- **Supersedes:** ADR-0004 · **Superseded by:** — · **Changed by:** ADR-0014 (how an app gets in)

## Context

Four friends get the program. The boss wants no own server: the apps share one online database, and every app does its own maths. A server that loads data on request may be added later and would write to the same database; the apps would still read it themselves. This decides which database, and how an app gets in. Which tables there are is settled with the requirements of TEAM.

**Fixed by the boss on 2026-12-28**

- The database is a cache. Apps calculate everything themselves and keep a local copy of what they use and of what their player typed in. It can be emptied or moved without a loss.
- Whoever has a Riot key loads and writes. The others read, and leave update requests for accounts that are missing or outdated.
- Everything in it has the version of its format and the time it was loaded. Nothing is deleted while there is room.

## Decision drivers

1. Free storage; speed does not matter (boss, 2026-12-28)
2. No cost, no credit card (boss: small group of friends)
3. No secret in the program or in the public repository (constitution)
4. Works without care, also after weeks in which nobody plays
5. A leaked or lost access does little harm and can be blocked for one person
6. Other kinds of clients and data can be added later (boss, 2026-12-28)
7. Fits TypeScript and Drizzle (ADR-0002)

**How much space is needed.** Measured on a copy of the real data file with 1,233 matches, average per match:

| What is stored | Size | Matches in 1 GB, roughly |
|---|---|---|
| Riot's complete answer, as stored on the PC today | 10.8 KB | 90,000 |
| The same, packed more tightly | 7.7 KB | 130,000 |
| What the app uses, with the course of the match | 2.3 KB | 400,000 |
| What the app uses, without the course | 0.4 KB | over 1 million |

Five players with 1,200 matches each are 6,000 matches, so about 14 MB. The complete answer stays on the PC that loaded it (ACC-013).

## Options

| Driver | A) Neon | B) Turso | C) Supabase |
|---|---|---|---|
| Free storage | 1 GB | **5 GB** | 0.5 GB |
| Credit card | Not needed | Not needed | Not stated |
| Nobody uses it for weeks | **Sleeps, wakes by itself** | Its documentation says archived after 10 days, the owner wakes it with a command; an older post says otherwise | May pause after 7 days, the owner wakes it |
| Block one person | **Yes** | No, only everybody at once | Yes |
| Own ratings only | Possible, by row | No, by table only | Possible, by row |
| Limits that could matter | 5 GB download and 100 compute hours a month, then it stops until the next month | 10 million written rows a month | 5 GB download a month |
| Undo | 6 hours | 24 hours | None |
| Fit | PostgreSQL, own table definitions | **SQLite, as in the app** | PostgreSQL, own client |
| Outlook | Free storage was doubled in October 2026 | Bought by Supabase in October 2026; nothing said about the free plan | No reduction found |

**Left out:** Cloudflare D1 (without a server program, every friend would hold a key to all databases of the account), Cloudflare R2 and Backblaze (files only), MongoDB (pauses after 30 days, no web access any more), CockroachDB (only a trial left), Oracle (stops after 7 days), Azure (credit card, address of every friend in a firewall), Aiven (switches off), TiDB (third kind of SQL, driver in beta), Firestore (no SQL, 50,000 reads a day), a shared folder (everybody can delete everything, no queries).

**Recommendation (Claude):** A, Neon. Measured, the storage is enough for many years, so the other drivers decide: it needs no care after a break, and one person can be blocked without new codes for all. The adviser preferred B because it assumed 18 KB for a match; with the measured size its larger storage has no use. Would change if the complete answers of Riot were to be shared for more than about 100,000 matches. Reversal cost: low, because it is a cache behind one interface in `src/data/`; every app uploads again.

**Not verified, to be tried first with a real account:**
- An access per person, made with plain SQL, works with Neon's web driver and is held to its own rows. Accesses made in Neon's own pages get around the row rules, so they must not be handed out.
- How many compute hours five apps use.
- Whether Riot's terms say anything about a database shared among friends. Riot passes on requests of players to delete their data, so deleting one account must be possible.

**Sources (checked 2026-12-28):** Neon [plans](https://neon.com/docs/introduction/plans), [no pausing](https://neon.com/faqs/does-neon-pause-inactive-projects), [roles](https://neon.com/docs/manage/roles), [driver](https://neon.com/docs/serverless/serverless-driver), [1 GB](https://neon.com/blog/neon-free-plan-1-gb-per-project) · Turso [prices](https://turso.tech/pricing.md), [archiving](https://docs.turso.tech/cli/group/unarchive.md), [older post](https://turso.tech/blog/turso-cloud-debuts-the-new-developer-plan), [blocking](https://docs.turso.tech/cli/db/tokens/invalidate), [rights](https://docs.turso.tech/sdk/authorization/fine-grained-permissions.md), [new owner](https://turso.tech/blog/turso-is-joining-supabase) · Supabase [prices](https://supabase.com/pricing), [pausing](https://supabase.com/docs/guides/platform/free-project-pausing), [backups](https://supabase.com/docs/guides/platform/backups) · [Cloudflare rights](https://developers.cloudflare.com/fundamentals/api/reference/permissions/) · [Riot's terms](https://developer.riotgames.com/terms)

## How an app gets in (any option)

1. The boss opens the free account and enters its address once in the app, which stores it encrypted, like the Riot key.
2. The app makes an invite code for each friend. The friend pastes it once. No code is in the program.
3. A match is stored under Riot's number for it, and a second app that loads the same match changes nothing.
4. Players are found by their Riot ID, because Riot's internal IDs differ from key to key.

## Decision

A, Neon. Chosen by the boss on 2026-12-28, following the recommendation.

## Consequences

- There is no server program and no login. An invite code stands for one person and can be blocked alone. Discord is left as a place to post something (idea in `features.md`).
- Before anything is built on it, the three points under "Not verified" are tried with a real account, which the boss opens.
- The maths stays in every app. A new version of the app that calculates differently needs no change in the database.
- The constitution still speaks of a key "held by the team server". To change with the boss when TEAM is specified.
- Neon's web driver (`@neondatabase/serverless`) was approved by the boss on 2026-12-31. It is added when TEAM is built.
- Enemy teams are archived, not deleted (ADR-0006, revision of 2026-12-28), so the shared copy needs no rule for deleting either, except for a player who asks for it.

**Changed since:** the codes for friends are gone, the login comes with the app (ADR-0014, 2026-12-31). Outdated means two hours instead of 24, and short loads for others need no question (boss, 2027-01-01; TEAM-005, TEAM-006).
