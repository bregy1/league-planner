# CR-0075 The shared database and its activation codes

- **Type:** baseline · **Status:** verified · **Opened:** 2027-01-01
- **Intent:** The boss sets up the shared database in the app and gives each friend an own activation code, which their app keeps.

## Why

Part 1a of sharing (`product/team.md`). The boss, 2027-01-01: "I give the key or login to my friends manually, it has to be entered in the settings and is stored locally."

## Scope

TEAM-001, TEAM-003, TEAM-012, TEAM-013, as in `product/team.md`; how it works inside is in `tech/sharing.md`. All tables of parts 1a and 1b are made at once, so that the boss needs the login of the owner only once.

What comes with part 1b, because there is no exchange before: "the first exchange begins" (TEAM-001.S1), "their numbers appear" (TEAM-003.S1), known accounts without a Riot key (TEAM-003.S3). Part 1a is not given to friends alone.

## Regression guards

- NFR-SEC-001: the Riot key SHALL CONTINUE TO be in no log, no export and no answer to a page.
- SET-026: a saved file SHALL CONTINUE TO hold no key, and no code either.
- SET-001: without a code and without a key the first page SHALL CONTINUE TO be SCR-setup.
- Without a code the app SHALL CONTINUE TO ask nothing at the shared database.

## Impact

New: `src/core/activation.ts`, `src/data/shared/` (tables and all SQL for them), `src/main/sharing.ts`, `src/ui/sharing/`. Changed: first page, settings, `main.ts`, `preload.ts`. New library: @neondatabase/serverless (approved 2026-12-31). For tests: a PostgreSQL that runs inside the tests, still to be approved.

## Risks

- Nobody has tried a login made by plain SQL with Neon's web driver. The app tries every code before it shows it, so the first step of the boss is the trial.

## History

- 2027-01-01 opened and approved: the wish of the boss, after an independent review of the design
- 2027-01-01 verified
