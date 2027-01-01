# CR-0092 The icons of Riot

- **Type:** change · **Status:** verified · **Opened:** 2027-01-01
- **Intent:** Lanes and ranks carry the icons of the game instead of our own drawings.

## Why

The boss, 2027-01-01: "for lanes and roles use the same icons as riot does, ideally also for ranks! so dont have an own graphic use riots." Everybody who plays knows them without looking twice.

## Affected

STAT-024.S1, SCOUT-032.S1. In the code only `RoleSymbol.tsx` and `Crest.tsx`, which every page uses, and ten pictures in `src/ui/ranks`.

## May we?

Riot lists the emblems and the lane icons for download on its page for developers, without saying what for. Its "Legal Jibber Jabber" allows free fan projects, and forbids its logos and trademarks as the logo of a project; whether a tool like this one may use these icons is not said clearly. The boss knows this and decided for them on 2027-01-01. The tool is free and for five friends, and Riot's notice stands in the settings. Should Riot object, the own drawings are in the history of the repository (`0fd5584`).

## Other spec updates

- `design/tokens.md`: "Tiers" and "Roles".

## Regression guards

- NFR-ACC-001, SCOUT-032.S1: the word SHALL CONTINUE TO be there for the pointer and for screen readers.
- SCOUT-011: the broken frame around a suggested role, and the question mark without one, SHALL CONTINUE TO stand.
- STAT-030: the symbol SHALL CONTINUE TO take the colour of the place where it stands.

## History

- 2027-01-01 opened and approved: asked for by the boss, and the download as well
- 2027-01-01 verified
