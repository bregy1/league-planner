# ADR-0011 Numbers for the lane alone

- **Status:** accepted · **Date:** 2026-12-31
- **Decided by:** the boss · **Prepared by:** Claude, with a research agent and own test calls
- **Affected spec IDs:** CNTR (a new requirement), CNTR-012, ADR-0003
- **Supersedes:** — · **Superseded by:** —

## Context

The boss, 2026-12-31: "Also lane counter should have its own thing. But only if we can actually get lane counters right!" A win rate says who wins the game, not who wins the lane. For the lane we need the lead in gold, minions and experience at 15 minutes for each pair of champions, with the number of games behind it.

## What decides it

1. A real number with its number of games, no opinion.
2. Enough games for each pair.
3. Automated access is not forbidden, and the load on the source stays small.

## Options

| Source | What it has | Access | Verdict |
|---|---|---|---|
| **metabot.gg** | Gold, minions and experience at 15 minutes for each pair, with games; Emerald and above, current patch. Fizz: 95 opponents, 19 of them with 1,000 games or more | Robots rules allow the pages and exclude `/api/`. Terms: personal and not commercial use, a reasonable rate, a link to the exact page. Storing is not mentioned | **Recommended** |
| Own matches | Gold at 15 minutes is stored already | None needed | Not enough: ±200 gold for one pair needs about 225 games, and 4,000 matches give that only for the average of about 11 champions for each role. Good as an addition |
| OP.GG | Who has the "lane advantage", without a number or games | Used already | Not used: an opinion we cannot check |
| Lolalytics | Win rates only in the lists we read | Used already | Nothing for the lane |
| Do without | — | — | The tab "General counters" stays the only one |

## Recommendation

Use metabot.gg with the rules of ADR-0003: only the pages of the chosen enemy and of the own pool, one request at a time with a pause, once per patch, an honest program name, source named with a link. Mix the own games in, so that 58 own games weigh as much as the public number. Show value, games and range, and "too few games" instead of a number that is mostly luck.

**What would change it:** a no from the site, or numbers that do not fit the stored matches. That is checked before the page is built, against the averages of the champions with enough own games.

## Decision

metabot.gg, as recommended. The boss, 2026-12-31: "sure". Built with CR-0063.

## Consequences

- One more source that can fail or change its pages. Without it only the lane part is missing.
- Being ahead matters: in the stored matches, mid players who were ahead at 15 minutes won about 63% of their games.
- Easy to take back: one source file and one tab.

## Not verified

- Whether the site minds that the values are stored on the PC. Its terms do not mention it.

## Checked before it was built (2026-12-31)

1,296 stored lane games on 481 pairs were compared with 13 pages. Our lead divided by the lead of the source, so 1 is a perfect fit:

| | Gold | Minions | Experience |
|---|---|---|---|
| All stored patches | 0.85 ± 0.10 | 0.70 ± 0.08 | 1.28 ± 0.14 |
| The last three patches (358 games) | 0.98 | 0.91 | 1.29 |

The direction is right for all three. Minions fit worst, above all in the jungle (0.37 ± 0.32); old patches are the likely reason, which is not proven. About half of the pairs on a page have fewer than 200 games and say so.
