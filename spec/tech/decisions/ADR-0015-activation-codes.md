# ADR-0015 Everybody gets an own activation code

- **Status:** accepted · **Date:** 2027-01-01
- **Decided by:** the boss · **Prepared by:** Claude
- **Affected spec IDs:** TEAM-001, TEAM-003, TEAM-010, TEAM-012, TEAM-013, NFR-SEC-001, the constitution
- **Supersedes:** ADR-0014 · **Superseded by:** —

## Context

With ADR-0014 the login to the shared database was to be part of the installed app. The installer lies on GitHub for everybody, so everybody could have read the login out of it. The boss, 2027-01-01: "I want to go with an "activation code" or "login" I have to share them and they need that to login to the database. It is a bad idea to keep it just open actually. I give the key or login to my friends manually, it has to be entered in the settings and is stored locally."

## Options

| Way | For | Against |
|---|---|---|
| **One code for each person** | One can be blocked alone; the database knows who wrote what; the code also says whose accounts these are, so a friend enters nothing else | The boss makes five codes instead of one |
| One code for all | One text to hand out | Lost once, everybody needs a new one; whoever has it can change its password and lock out all others |
| The login in the app (until now) | Nothing to enter | Open to everybody who loads the installer |

**Recommendation (Claude):** one code for each person.

## Decision

An activation code that the boss hands out and the friend enters once in the settings. That each person gets an own one is taken by Claude as an assumption (A-350), because the boss only asked for a code.

## Consequences

- **Nothing about the database is in the repository or in the installer,** not even its address. The code holds all of it.
- A code is an own login of the database with a random password. It is kept like the Riot key: encrypted by Windows, never shown again in full, in no log and in no saved file.
- The codes are made and blocked in the app, by whoever types in the login of the owner (Neon shows it under "Connect"). It is used for this once and not kept. The boss uses a code for everything else as well.
- What a code can do stays as tried on 2026-12-31 on the real project: read, add and change; not delete, empty or change tables, and make no new logins. Matches can only be added. What can be changed keeps its earlier versions, which a code can neither change nor remove.
- With an own code somebody can change the password of this one code. That locks out nobody else, and the boss makes a new one.
- What is shared still holds nothing private: no matchup notes marked as private, no key, no settings, no AI analysis. All five see all of it.
- The constitution loses its exception for a login in the program.
- **Known risk:** whoever has a code can use up the free download or the hours of a month, and the shared database then stands still until the next one. Nobody loses data: every app has its own copy. Without an own server this cannot be prevented (`tech/sharing.md`).
- **Not verified:** a login made with plain SQL reaches the database through Neon's web driver. To be tried before friends get codes.
