# ADR-0002 TypeScript, React and SQLite behind a data layer

- **Status:** accepted · **Date:** 2026-12-27
- **Decided by:** the boss · **Prepared by:** Claude, with a research agent
- **Affected spec IDs:** all v1 areas
- **Supersedes:** — · **Superseded by:** —

## Context

ADR-0001 sets Electron. This record sets the language, screens, database access, texts and tests. The boss wants SQLite that can later be exchanged for another SQL database, no key-value store, and does not mind which frameworks are used.

## Decision drivers

1. The maths must run in the app and on the later team server without a second version
2. SQLite now, another SQL database later (boss, 2026-12-27)
3. Widely used, well documented parts, because Claude maintains them

## Options

| Part | Choice | Version on 2026-12-27 | Considered instead |
|---|---|---|---|
| Language | TypeScript | 7.1 | Rust or C# for the core: second language, no gain here |
| Screens | React with Vite | 19.3 / 8.4 | Svelte, Vue: fine too, smaller ecosystem |
| Charts | Own small SVG parts, as in the mockup | — | Chart libraries: heavy for seven simple forms, and they fight the visual concept |
| Database layer | Drizzle | 0.45 | Kysely: D1 only through add-ons. Prisma: heavier, special path for D1 |
| SQLite driver | better-sqlite3 | 13.2 | Node's built-in driver: needs a pre-release of Drizzle |
| Outside data check | Zod | 4.6 | Unchecked answers: breaks silently when a source changes |
| Texts | i18next with react-i18next | 27.2 / 18.0 | — |
| Tests | Vitest, Playwright | 5.1 / 1.66 | — |
| Installer | electron-builder | 26.18 | — |

**Recommendation (Claude):** as listed. Reversal cost: low for single parts, high for the language.
**Verified in slice 0 (2026-12-27):** better-sqlite3 13.2 brings ready-made files and works in Electron 45.8.2 without a compiler. Vitest is installed as 4.1, because 5.1 does not support the Node version on the boss's PC.

## Decision

As listed, accepted by the boss on 2026-12-27.

## Consequences

- **Positive:** the same maths and table definitions work in the app and on Cloudflare D1.
- **Negative and risks:** moving to PostgreSQL still means rewriting the table definitions and copying data; see "Changing the database later" in `../architecture.md`.
- **Sources (checked 2026-12-27):** npm registry for versions, [Drizzle databases](https://orm.drizzle.team/docs/get-started), [Kysely dialects](https://kysely.dev/docs/dialects), [Prisma SQLite](https://www.prisma.io/docs/orm/core-concepts/supported-databases/sqlite)
