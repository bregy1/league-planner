# CR-0064 Numbers for champions nobody of us plays

- **Type:** change · **Status:** verified · **Opened:** 2026-12-31
- **Intent:** "In general" and the synergies of the enemy have numbers also for champions outside the pool.

## Why

The boss said yes on 2026-12-31 to: load the 15 most played champions of a lane when "In general" is opened on SCR-blind, and the main champions of the next enemy team for the synergies.

## Regression guards

- CNTR-001.S4: a request SHALL CONTINUE TO hold nothing about a player.
- CNTR-002: everything SHALL CONTINUE TO be asked for once per patch, one request at a time, with a pause.
- CNTR-001: the champions of the own pool SHALL CONTINUE TO come before all others that were not asked for by a click.

## Impact

`src/main/counterLoad.ts`, `src/main/synergies.ts`, `src/ui/pages/BlindPick.tsx`, both languages. No migration.

## Other spec updates

- `tech/decisions/ADR-0003`: the rule which champions are asked for.

## History

- 2026-12-31 opened and approved: asked for by the boss in the feedback after trying the app
- 2027-01-01 verified
