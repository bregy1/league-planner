# CR-0077 The learning plan only searches by name

- **Type:** change · **Status:** verified · **Opened:** 2027-01-01
- **Intent:** The dialog of the learning plan has one search field for the champion and no lanes.

## Why

The boss, 2027-01-01: "In learning plan, it is not needed for champion selection to have the lane assignment. Just leave the search box where user can type. That is enough."

## Regression guards

- POOL-011: the dialog "Add champion" of the pool SHALL CONTINUE TO ask for the role, because the pool is kept by role.
- POOL-007.S1: a champion already in the plan SHALL CONTINUE TO be impossible to add twice.

## Impact

`src/ui/PlanDialog.tsx`, one test. No migration. In the dialog of the pool the open list now ends within the dialog: closing a longer one moved the buttons away from the mouse.

## Other spec updates

- `design/screens.md`: SCR-pool, dialog "Add to the plan".

## History

- 2027-01-01 opened and approved: the wish of the boss
- 2027-01-01 verified
