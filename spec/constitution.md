# Constitution — League Team Planner

The non-negotiables for this app. Every spec file, plan and line of code respects them. Only the boss changes this file; a significant change also gets an ADR (`/spec-decide`).

## Ways of working

- **Spec first.** `spec/` is the single source of truth; its conventions are in `spec/README.md`. The spec changes first, then the code. Code contains no behaviour the spec does not ask for.
- **Assume small, ask big.** For this project the boss asked Claude to make assumptions where possible. Every assumption that shapes the app is written into `product/assumptions.md` and reported. Scope, cost, privacy and anything expensive to reverse are still asked. _(Boss, 2026-12-27; replaces the kit rule "ask, never assume".)_
- **The boss does not read code.** Results are shown as a running app, screenshots or mockups, never as a diff to approve.
- **Past decisions may change.** If a decision turns out bad, Claude says so and proposes the change with its cost.
- **Small slices.** Each change request ends in something the boss can open and use.

## Decision rights

| Decision | Who decides | Recorded in |
|---|---|---|
| Scope, priorities, releases | Boss | `product/features.md` |
| Behaviour: approving requirements and change requests | Boss | `product/<area>.md`, `changes/` |
| Technology, services, architecture | Boss, on Claude's recommendation | ADR in `tech/decisions/` |
| Visual direction | Boss | `design/direction.md` |
| Small, reversible details | Claude, mentioned in its report | — |

## Platforms

- **Target:** Windows 11 desktop, window from 1100 × 700 px. Must also be usable at half a screen beside the game client.
- Mac and Linux are not tested. Nothing is built in a way that rules them out.
- No mobile version.

## Languages

- **Source language:** English · **Prepared:** German. v1 ships in English. _(Boss, 2026-12-27.)_
- All user-facing text goes through i18n keys from the first line of code. Dates, times and numbers follow the user's locale.
- Champion, item and queue names come from Riot's data in the chosen language.

## Quality bars

- **Tests:** every scenario of an implemented requirement is proved by an automated test. The maths (estimate, merged value, draft) is also tested against worked examples with known results.
- **Accessibility:** the musts in `design/direction.md` (assumption A-11).
- **Speed:** switching accounts or filters updates the page in under 200 ms with 5,000 stored matches.
- **Offline:** everything already fetched stays usable without internet.

## Data, privacy and rules of others

- **Local first.** All personal data stays on the player's PC. Only what a player shares with a team leaves it (v2), and that is treated as public _(boss, 2026-12-31, ADR-0014)_. One exception: OP.GG gets the Riot ID of an account whose profile is opened, for its past ranks _(boss, 2026-12-31, ADR-0003)_.
- **No tracking, no analytics.**
- **No secrets in the repository or in a distributed program.** The Riot key is entered by the player and stays on their PC, as does the key for an own AI. One exception, decided by the boss on 2026-12-31: the restricted login to the shared database comes with the program that is handed out, but is not in the repository (ADR-0014).
- **Riot's policies apply**, also to a private tool. In particular: the tool never calls its estimate a rank or MMR, never tries to identify players who hide their name, always offers several options instead of one order, and shows Riot's non-endorsement notice.
- **Fetch politely.** Cache for at least 24 hours, one request at a time per site, only for champions the player needs. When a site blocks automated access, we stop and do not work around it.
- **Every outside source is replaceable** and the app keeps working when one fails.
