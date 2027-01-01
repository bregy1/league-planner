# ADR-0014 The login to the shared database comes with the app

- **Status:** superseded by ADR-0015 · **Date:** 2026-12-31
- **Decided by:** the boss, against the recommendation · **Prepared by:** Claude
- **Affected spec IDs:** TEAM-001 to TEAM-003, NFR-SEC-001, the constitution
- **Supersedes:** the part "How an app gets in" of ADR-0008 · **Superseded by:** ADR-0015

## Context

The database is Neon (ADR-0008). Until now each friend was to paste a code of their own.

## Options

| Way | For | Against |
|---|---|---|
| A code for each friend | One lost code can be blocked alone; nothing in the program | Everybody has to paste a long text; more to build |
| **The login is in the app** | Nothing to do for friends | Whoever has the file can read the login out of it, read everything, add things, and fill up the storage |

**Recommendation (Claude):** the code for each friend.

## Decision

The login is in the app. The boss, 2026-12-31: "I don't really care about db credentials or whatever, the data used in this app is public anyways. We don't officially make it public, but we can treat it like that."

## Consequences

- **What is shared is treated as public.** Nothing private may be written there: no matchup notes marked as private, no key, no settings, no AI analysis.
- The login in the app may read, add and change rows, and nothing else: it cannot delete, empty or change tables. Something deleted is a mark in its row.
- The login of the owner is never in the app that is handed out, nor in the repository. Neither is the login of the app in the repository: it is added when the installer is built.
- **Tried on the real project on 2026-12-31** (in one transaction that was undone, nothing stayed): with such a login reading and adding works; deleting, emptying, removing or changing tables, new tables, new logins and temporary tables are all refused.
- "May change" includes overwriting. So matches can only be added and never changed with this login, and what has to be changeable (teams, pools, labels, drafts) keeps its earlier versions in a table that can only be added to.
- One person cannot be blocked alone. When something goes wrong, the owner changes the login, and everybody gets it with the next version.
- Every app has a local copy, so a filled or damaged database can be emptied and built up again (ADR-0008). Neon can undo the last 6 hours.
- The apps check what they read, because anybody could have written it.
