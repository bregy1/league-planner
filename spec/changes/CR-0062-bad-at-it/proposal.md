# CR-0062 Champions I do not want

- **Type:** change · **Status:** verified · **Opened:** 2026-12-31
- **Intent:** A champion the player has marked as bad for them or parked is never recommended to them.

## Why

The boss, 2026-12-31: "I like a player to be able to add 'I suck at'. So for example on Galio I have a decent amount of games but I just suck at it." And yes to: a champion set to "Parked" is never named in the draft.

## Regression guards

- POOL-002: the estimate SHALL CONTINUE TO come from the games alone.
- POOL-004.S5: a champion the app itself has parked SHALL CONTINUE TO be no choice of the player, and is not held back in the draft.
- DRAFT-012: the values of all other champions SHALL CONTINUE TO be the same.

## Impact

`src/core/types.ts`, `src/core/pool.ts`, `src/core/counters.ts`, `src/core/blindPick.ts`, `src/core/advice.ts`, `src/main/fixtures.ts`, `src/ui/MyChampions.tsx` and the tables that show the label, both languages. No migration: the status is a text.

## Other spec updates

- `product/glossary.md`: "Bad at it" / "Liegt mir nicht".

## History

- 2026-12-31 opened and approved: asked for by the boss in the feedback after trying the app
- 2027-01-01 verified
