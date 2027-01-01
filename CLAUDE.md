# League Team Planner

A personal League of Legends companion that combines all my accounts into one picture, shows which champions I can really play, and later helps my team pick and counter in tournament drafts.

## How we work here

This project is **spec-driven**: `spec/` is the single source of truth. Read `spec/README.md` (conventions) and `spec/constitution.md` (non-negotiables) before you touch the spec or the code. Change the spec first, then the code.

- The boss does not read code. Show results as a running app, screenshots or mockups, and keep reports short and in plain words.
- Make small assumptions yourself, write them into `spec/product/assumptions.md` and report them. Ask about scope, cost, privacy and anything expensive to reverse.
- The build order is in `spec/product/features.md`. One slice = one change request = something the boss can open and use.

The project expects the **claude-skills** kit (https://github.com/bregy1/claude-skills): `/spec-write`, `/spec-decide`, `/spec-change`, `/spec-plan`, `/spec-implement`, `/spec-verify`, `/spec-close`.

## Git

- `master` holds only working versions. Decided by the boss on 2026-12-27.
- For a change, run the types and the tests of the touched parts. The whole set runs before a release and after a big feature. Decided by the boss on 2027-01-02.
- Every slice is built on its own branch (`slice-3-champion-pages`), with a commit per finished part. Merged and pushed to `master` when it is verified.
- The repository on GitHub is public. No keys, no real names, no real match data.

## Stack

Short version of `spec/tech/architecture.md`; reasons are in `spec/tech/decisions/`.

- Windows desktop app with Electron, no server in v1 (ADR-0001, accepted)
- TypeScript, React, Vite, SQLite through Drizzle, i18next, Vitest, Playwright (ADR-0002, accepted)
- Riot API, OP.GG interface, Lolalytics scraped politely, Data Dragon (ADR-0003, accepted)
- v2: one shared online database, Neon, reached directly by every app, no own server (ADR-0008); each person enters an own activation code that cannot delete; nothing about the database is in the repository or the installer (ADR-0015)
- One unsigned installer, updates from GitHub releases (ADR-0013); the player's own AI by plain web requests (ADR-0012); lane numbers from metabot.gg (ADR-0011)
- Recommendations are plain maths; AI explains from v3 on (ADR-0005, accepted)

## Commands

- Install: `npm install --ignore-scripts` (without it better-sqlite3 wants to be compiled), then `npx install-electron` once
- Run: `npm start` (builds first)
- Check types: `npm run typecheck`
- Test the logic: `npm test`
- Test the running app: `npm run test:app` (windows stay invisible, because the boss uses the PC meanwhile; uses its own data folders and a stand-in for Riot)
- After a change in `src/data/schema.ts`: `npm run db:generate -- --name <what>`

The data of the installed app is in `%APPDATA%\League Team Planner`, or in the folder that `storage.json` there names. Never delete or change it; tests must always pass `--user-data-dir`.

Tests keep their data in the folder of the run (`tests/tempFolder.ts`), which is deleted at the end. They must not write anywhere else.

## Team

`backend-developer` (core, sources, data), `test-automator`, `code-reviewer`, `ui-designer`, `architect-reviewer`; for v2 also `auth-integration-engineer`, `api-designer`, `security-auditor`. No mobile agents.

## Design

The clickable mockup is `spec/design/mockups/concept.html`. Open it in a normal browser, so that champion pictures load. It shows the intended look and behaviour with invented data; the spec text wins where they differ.
