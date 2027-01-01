# ADR-0016 The app reads the pages of the leagues

- **Status:** accepted · **Date:** 2027-01-02
- **Decided by:** the boss · **Prepared by:** Claude, with a research agent
- **Affected spec IDs:** IMP-001 to IMP-010, SCOUT-002
- **Supersedes:** the rows "Names of a team" and "Prime League" of the sources in ADR-0006 · **Superseded by:** —

## Context

Until now the app opened no page of a league: names were typed in or pasted (A-83). The boss wants matches and teams in the app without typing. The boss, 2027-01-02: "I allow to add league and tournament pages, so we change that rule." And for the Prime League: "I would go with a workaround, I just paste the html of a team … copying the html once per team is fine."

## Options

| Way | For | Against |
|---|---|---|
| **Alpine League read by the app, Prime League pasted** | The first runs by itself; the second needs no program on a site that turns programs away | Two ways; a paste for each team and each match of the Prime League |
| Both pasted | One way | The Alpine League needs work that is not necessary |
| Both read by the app | Nothing to do by hand | The Prime League turns programs away, and the app does not get around that |

## Decision

- **Alpine League:** the app reads its public pages, without an account there.
- **Prime League:** the app never opens its pages. It reads what a person copied out of their own browser.

## Consequences

- **Polite at the Alpine League:** only the page of our own team and those of its coming matches, once a day and on request, one after the other with two seconds between them, with the neutral sender. Its `robots.txt` counts. When it refuses, the app stops for a day and says so; it never tries another way in.
- **A copied page holds more than the match:** the name and accounts of the person who is signed in, a security token, tickets. Only the listed parts are read, and the text is thrown away at once (IMP-006).
- A page can change its structure on any day. Then the app says so, and names can be typed or pasted as before.
- No library is needed: the window can take a page apart without running its scripts.
- **What the boss may still want to do:** write a short message to the Alpine League. It is a small association, and nothing in its terms speaks for or against programs.
- **Not verified:** how a page of the Prime League looks before the line-ups are handed in, and its English version.
- **Sources (checked 2027-01-01):** [robots.txt](https://www.alpineleague.gg/robots.txt), [terms](https://www.alpineleague.gg/terms), [imprint](https://www.alpineleague.gg/imprint)
