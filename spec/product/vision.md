# Vision — League Team Planner

## Idea

A personal League of Legends companion that combines all my accounts into one picture, shows which champions I can really play, and later helps my team pick and counter in tournament drafts.

It starts as a tool for one person on one Windows PC. It is built so that a few friends can use it later and share their profiles in a team.

## Problem

- **Statistics are split by account.** Sites like League of Graphs and op.gg show one account at a time. Someone with several accounts never sees their real numbers.
- **"Can I play this champion?" is a gut feeling.** Public sites show a win rate, but not how much a win rate from 8 games is worth, and they have no place for the player's own opinion or learning plan.
- **Counter information is generic.** It ignores which champions I actually play, my own record in the matchup, and what I noted last time.
- **Teams draft blind.** Before a tournament match nobody has an overview of what the five players can play and what fits against the enemy picks.

## Goal and success

A hobby project for the boss and friends. No revenue, no public launch, no growth goal.

| Goal | Measure | Target | By |
|---|---|---|---|
| **One picture of all my accounts** (north star) | The boss opens this tool instead of a stats site after playing | Most play days | 4 weeks after v1 |
| Know what I can play | Every champion with 10+ games has an estimate and an own rating | All of them | 4 weeks after v1 |
| Pick better in champion select | Time from "enemy picked X" to a ranked answer from my own pool | Under 10 seconds | v1 |
| Draft together | A real tournament draft done with the tool by the whole team | One match | v2 |

_The measures are assumptions A-10 in `assumptions.md`; correct them there._

## Target users

1. **The boss**, playing on several own accounts, on a Windows PC. Uses the tool after games (statistics), between games (champion pool, learning plan) and during champion select (counters).
2. **The team** (from v2): about 5 to 10 friends who play amateur tournaments together. They need their own profile and a shared view for the draft.

### Roles in the app

- **Player:** owns a local profile with their accounts, ratings and notes.
- **Team member** (v2): a player who shares their champion pool with a team.
- **Team owner** (v2): the member who created the team; can invite and remove members.

## Core value

It answers "what should *I* play now?" with my own games across all my accounts, not with an average player's numbers.

## Principles

- **My pool over the meta.** Every recommendation starts from champions the player can play. A perfect counter that nobody can play is no help.
- **Honest numbers over impressive numbers.** Few games give a wide range, and the tool says so. It never shows a precise score it cannot back up.
- **Measured and personal stay apart.** What the data says and what I say are always shown side by side and never mixed into one hidden number.
- **Fetch over rebuild.** Statistics that others already maintain are fetched. We only build what they do not offer: combining accounts, my own view, the team.
- **Few places, well connected.** Solo and Team are separate areas, and every page answers one question. A new feature has to fit into an existing page or group. If it does not, it needs a very good reason.

## Non-goals

- **No public website or product.** No sign-up for strangers, no marketing pages, no store release.
- **No chat and no friend list.** Discord does that. Teams are the only social element.
- **No own statistics crawler.** We do not collect millions of matches to calculate champion win rates.
- **No in-game overlay and no automation of the game client.** Too fragile and too close to Riot's rules.
- **No alternative rank or MMR.** The estimate is about my champions compared with my own average, not about how good a player is.

## Discovery status

| # | Topic | Status | Where |
|---|---|---|---|
| 1 | Idea & problem | done | this file |
| 2 | Goal & success | partial (measures assumed) | this file |
| 3 | Users & context | done | this file |
| 4 | Value, principles, non-goals | partial (proposed by Claude) | this file |
| 5 | Feature map & MVP cut | done | `features.md` |
| 6 | Key journeys | done | `journeys.md` |
| 7 | Design direction | done | `../design/direction.md` |
| 8 | Glossary | done | `glossary.md` |
| 9 | Risks & constraints | done | `../tech/architecture.md`, `assumptions.md` |

Last round: 2026-12-27 — all topics, from the boss's first brief — plan and mockup accepted by the boss the same day
