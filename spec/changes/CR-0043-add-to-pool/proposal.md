# CR-0043 Add a champion to the pool, mastery always visible

- **Type:** change · **Status:** verified · **Opened:** 2026-12-31
- **Intent:** The player decides what is in the pool, also without a game on it, and sees the mastery of every champion there.

## Why

The boss, 2026-12-31: "In champion pool, would be nice to also see the champion mastery. Also I am missing a feature to just add a champ as 'main' or playing, if I really want to. Just in case I haven't played games on it or whatever."

The column for mastery exists, but below a width of 1240 it is hidden. A status can be chosen today only for a champion with a stored game.

## What changes

1. Mastery stays visible at every width.
2. "Add champion" in the head of "My champions": champion, role, Main or Playing. Without a game on it, the row says so and shows no results.
3. The dialog offers the champions with the most mastery that are not in the pool.

## Affected

- **IDs:** ADDED POOL-011 · MODIFIED POOL-001, POOL-009
- **Screens:** SCR-pool

## Regression guards

- POOL-003: a champion without 20 games SHALL CONTINUE TO be none to rely on.
- POOL-004: the three champions the app sorts into Main SHALL CONTINUE TO be there beside those the player chose.
- POOL-007: adding to the learning plan SHALL CONTINUE TO work as it does.
- CNTR-001: every champion that is Main, Playing or Learning SHALL CONTINUE TO be an answer on SCR-counter in its role.

## Impact

`src/data/schema.ts` (the role of an entry, migration), `src/data/store.ts`, `src/core/pool.ts`, `src/core/types.ts`, `src/main/service.ts`, `src/main/inputs.ts`, `src/ui/MyChampions.tsx`, `src/ui/pages/Pool.tsx`, a dialog that shares its search with `src/ui/PlanDialog.tsx`, `src/ui/style.css`, both languages.

## Other spec updates

- `design/screens.md`: SCR-pool gets the second dialog. `product/assumptions.md`: A-166, A-167. `product/champion-pool.md`, "Out of scope": the line about a status "Wish" goes.

## History

- 2026-12-31 opened; the request of the boss is the approval
- 2026-12-31 verified
