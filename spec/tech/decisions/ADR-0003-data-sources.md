# ADR-0003 Where the data comes from

- **Status:** accepted · **Date:** 2026-12-27
- **Decided by:** the boss · **Prepared by:** Claude, with a research agent and own test calls
- **Affected spec IDs:** ACC, STAT, POOL, CNTR, LIVE, DRAFT
- **Supersedes:** — · **Superseded by:** —

## Context

Own statistics need the player's matches. Counters need numbers from millions of matches, which we do not collect ourselves. The boss wants several sources combined and accepts scraping.

## Options for counter data

| Source | Access | Tested on 2026-12-27 | Verdict |
|---|---|---|---|
| **OP.GG** | Official public interface, no key | Works: Ahri against all lane opponents in one call; also synergies | **Use** |
| **Lolalytics** | No interface; numbers are inside the normal page; robots rules allow general access | Works: Ahri against about 170 champions in each of the five enemy roles, with number of games | **Use, scraped** |
| U.GG | None found | Refuses automated requests (403) | Not used |
| League of Graphs | None found | Bot protection, matchup pages excluded in its robots rules | Not used |
| Mobalytics | None found | Terms forbid scraping | Not used |

**Correction to what the boss was told:** the question said scraping would gain little. The test showed the opposite: only Lolalytics has numbers against enemies in *other* lanes. That is what counters against a whole team need (DRAFT).

## Decision

By the boss on 2026-12-27: OP.GG and, scraped, other sites. After the test this means Lolalytics.

| Need | Main source | If it fails |
|---|---|---|
| Own matches, timelines | Riot match service | OP.GG shows the latest matches of an account |
| Mastery, rank | Riot | Last stored value |
| Lane matchups | OP.GG and Lolalytics, merged (ADR-0005) | The one that works, own record, own marks |
| Matchups across lanes | Lolalytics | Lane only, and the page says so |
| Synergies | OP.GG | Left out of the sum, and the page says so |
| Who is strong this patch (added on 2026-12-31 with CR-0061) | OP.GG's own rating of each champion in each role, once per patch; earlier patches are those the app has stored | The part says that it is missing |
| Live game | Riot live service; players who hide their name stay hidden | The game's own local interface, without ranks (later) |
| Peak and past ranks (added on 2026-12-31 with CR-0044) | OP.GG, asked with the Riot ID when a profile is opened, at most once in 30 days | What the app has seen itself (STAT-033) |
| New versions of the app (added on 2026-12-31 with CR-0065) | The releases of the public repository on GitHub, only in the installed app | The app goes on with the version it has |
| An AI, only with a key of the player (added on 2026-12-31 with CR-0060) | The address the player enters, only on a click | Copy and paste |
| Lead at 15 minutes in the lane (added on 2026-12-31 with ADR-0011) | metabot.gg, read from its pages | The lane part says that it is missing |
| Our coming matches (added on 2027-01-02 with ADR-0016) | The public pages of the Alpine League, once a day, only with the link of the own team | Matches are entered by hand |
| Names, pictures | Riot Data Dragon | Stored copy |
| What a champion can do (added on 2026-12-29 with CR-0019, A-121) | Community Dragon, a public copy of the files of Riot's client: no key, one champion per second, once for each patch that is newer than the list that comes with the app (A-138) | Last stored values; without any, no plan and no "what a team brings", and the page says so |

## Consequences

- **Rules for scraping:** only champions in the player's pool and those the own team plays most (ADR-0006), an enemy that was chosen on Counter pick, the 15 most played champions of a lane when "In general" is opened on Blind pick or the pairs of two roles on Synergies, any other champion only after a click on it, and the three main champions of each player of the next enemy team (the last two decided by the boss on 2026-12-31), once per patch and at most once a day, one request at a time, no way around blocks, source named with a link. An honest program name is sent with each request.
- **No scraped content goes to an AI model.** The robots rules of Lolalytics reserve that. The AI (v3) only gets values we calculated ourselves.
- **Riot key:** personal key, entered in the settings and stored encrypted. It must not be part of a distributed program, so friends get their matches from the shared database and need no key; whoever has an own key can enter it and load too (ADR-0008).
- **Local client interface (LCU) is not used.** Riot does not support it officially and its future after the 2027 client is unclear.
- **Checked on 2027-01-01:** every account at Riot's developer page gets a development key of its own, meant for products that are not public; it ends after 24 hours. Nothing found there forbids that several friends each use their own, and nothing says it is allowed. A key must not be passed on, and one person may have one account only ([portal](https://developer.riotgames.com/docs/portal), [policies](https://developer.riotgames.com/policies/general), [terms](https://developer.riotgames.com/terms)). So every friend may enter an own key, and nobody has to (boss, 2027-01-01). No key ever goes into the shared database.
- **Follow-ups:** the boss has requested the personal key (told on 2027-01-01). OP.GG is settled: its help page "Can I use OP.GG data?" (shown by the boss on 2027-01-01, a year old) does not prohibit crawling or scraping in general, asks for the source to be named and for few requests, and keeps the right to restrict access. It hands out no data itself. So friends may use the app with it, as long as it stays free, names OP.GG and asks seldom. Its site terms are stricter about automated scripts (see the risks in `architecture.md`); if it objects, the app stops asking.
- **Not verified:** any Riot call with a real key; how far back Riot's match history goes today; request limits of OP.GG.
- **Checked on 2026-12-28:** Riot announced in 2019 that matches are kept for two years and timelines for one, both on a rolling basis; no newer statement was found, and the first load with a real key fits it. No source with a player's games from before that was found. Because of this the app keeps every match for good. ([Riot's announcement](https://www.riotgames.com/en/DevRel/match-history-retention-Change))
- **Not verified:** whether games played with tournament codes, as in leagues, appear among a player's matches.
- **Sources (checked 2026-12-27):** [Riot portal](https://developer.riotgames.com/docs/portal), [Riot policies](https://developer.riotgames.com/policies/general), [Riot update December 2026](https://developer.riotgames.com/devrel-update-december-2026.html), [OP.GG interface](https://github.com/opgginc/opgg-mcp), [Lolalytics robots](https://lolalytics.com/robots.txt)
