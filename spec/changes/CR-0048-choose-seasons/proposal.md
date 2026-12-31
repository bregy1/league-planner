# CR-0048 Choose seasons

- **Type:** change · **Status:** verified · **Opened:** 2026-12-31
- **Intent:** The player chooses one season or several together as the period of a page.

## Why

The boss, 2026-12-28: choose one season or several, like the accounts. It becomes pressing now: the season ends on 6 January 2027, and from the next day on "Season" alone shows almost nothing. A week later is the first match.

## What changes

1. The period can be one or several seasons with stored games, beside 30 days, 60 days and everything.
2. While the current season is short, the page offers the last one with one click.

## Out of scope

- Loading older seasons: the first load already takes what Riot still has (ADR-0003)
- Teams: they take the last season by themselves while the current one is short (A-78)
- Parts of a season (splits)

## Affected

- **IDs:** ADDED STAT-032
- **Screens:** the filters of SCR-overview, SCR-statistics, SCR-profile

## Regression guards

- STAT-007, STAT-008: "Season" SHALL CONTINUE TO mean the current season, also after a new one has started, without a click.
- NFR-PERF-001: numbers SHALL CONTINUE TO follow a click within 200 ms with 5,000 matches.

## Impact

`src/core/stats.ts` and `types.ts` (filter), `src/main/inputs.ts`, `service.ts` (which seasons there are), the filter bar, texts in both languages.

## Risks

- A filter that is hard to read. So it says in words what is chosen: "2026 + 2025".

## Other spec updates

- `design/screens.md`: the period filter. `product/features.md`, STAT: done.

## History

- 2026-12-31 opened and approved: on the roadmap since 2026-12-28 as "small, fits between any two slices"; the night's order was "just keep on working, also with next steps"
- 2026-12-31 verified
