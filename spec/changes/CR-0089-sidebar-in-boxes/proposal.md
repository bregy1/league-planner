# CR-0089 The sidebar in boxes

- **Type:** change · **Status:** verified · **Opened:** 2027-01-01
- **Intent:** One look at the sidebar says what belongs to Solo or Team, what is the library, and whose numbers count.

## Why

The boss, 2027-01-01, with a picture of the sidebar: "The solo section is a bit messy and bloated. So for example the library can visually go into its own "box like" thing and so do the sections which belong to team OR solo." And: "we should hide accounts where they are not applicable, like in docs and about we dont use them."

## Scope

SCOUT-021 changed. The four headings over the pages go, one of which stood over a single entry.

## Regression guards

- SCOUT-021.S1: the switch SHALL CONTINUE TO open the page shown last in each area.
- ACC-002 to ACC-007: ticking, moving and removing accounts SHALL CONTINUE TO work on every page that counts them.
- MATCH-013: the live match SHALL CONTINUE TO stand above the pages of Team.
- SET-012: symbol, name and colour SHALL CONTINUE TO be the same in the sidebar and at the top of the page.

## Impact

`src/ui/Shell.tsx`, `style.css`, four texts that go. Tests that read the sidebar: `docs`, `labels`, `live`, `accounts`, `access`.

## History

- 2027-01-01 opened and approved: asked for by the boss
- 2027-01-01 verified
