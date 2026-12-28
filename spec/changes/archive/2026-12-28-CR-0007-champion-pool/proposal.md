# CR-0007 Champion pool

- **Type:** baseline · **Status:** closed · **Opened:** 2026-12-28
- **Intent:** The player sees which champions they can really play and plans what to learn.

## Why

Slice 4 of the build order. Mockup `design/mockups/champion-pool.html` shown on 2026-12-28; the boss answered "it's fine to stick to plan".

## Regression guards

- STAT-015: own champions SHALL CONTINUE TO open SCR-champion from the overview and the statistics. (test: `tests/app/champion.spec.ts`)
- STAT-017: the order of the matchups SHALL CONTINUE TO be the same; POOL-008 uses it. (test: `tests/logic/champion.test.ts`)
- ACC-011: an update SHALL CONTINUE TO keep to Riot's limits. (tests: `tests/logic/`)
- SET-008, SET-010: existing data files SHALL CONTINUE TO open and to move. (tests: `tests/logic/store.test.ts`, `tests/app/storage.spec.ts`)
- NFR-PERF-001: a click SHALL CONTINUE TO be answered within 200 ms with 5,000 matches, now also on SCR-pool. (test: `tests/app/speed.spec.ts`)

## Impact

- New tables `pool_entry` and `mastery`; one more request per account and hour.
- New page, new group in the sidebar, two new box colours.

## Risks

- The data file gets a new version. The real one of the boss has over 1,200 matches: it is opened only by the finished, tested version.

## History

- 2026-12-28 opened and approved; small choices recorded as A-49 to A-57
- 2026-12-28 verified: two independent reviews, their findings fixed
- 2026-12-28 closed (spec v3.1)

## When closing

- `design/tokens.md`: box colours, together with those of CR-0004: learning plan `--panel #0f241a`, `--head #1e6540`, `--line #1c3d2b`; worth learning `--panel #121d33`, `--head #294f96`, `--line #213357`.
- `design/screens.md`: an opened champion stands under "Champion pool" in the sidebar (A-56).
