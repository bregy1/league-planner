# CR-0031 The champion labels get their own page

- **Type:** change · **Status:** approved · **Opened:** 2026-12-31
- **Intent:** The player sees what the app thinks every champion can do, and corrects it in the app.

## Why

The boss, 2026-12-31: "The app's list classification for champions, I will edit it on app release. Ideally in its proper page, for labelling it in the app! Everyone can edit the list and it is just stored in the central db later."

The labels decide which plan the Overview names (SCOUT-026) and what a team brings (SCOUT-028). Later the draft uses them to say what a team still lacks.

## What changes

1. A new page SCR-labels in the area Team with one row for every champion and a label in each column.
2. Two labels are new: how much crowd control a champion has, and its kind of damage. Nothing uses them yet; the synergies will. The kind of damage comes from the source (`tacticalInfo.damageType` of Community Dragon, ADR-0003).
3. A change by hand wins over Riot's data and survives new patches. It can be taken back.

## Affected

- **IDs:** ADDED SCOUT-038, SCOUT-039 · MODIFIED none: SCOUT-028 keeps its text, its labels just come from SCOUT-038
- **Screens:** SCR-labels (new), SCR-facts (follows the labels)
- **Mockup:** `design/mockups/synergies.html`, page "Champion labels".

## Regression guards

- SCOUT-028.S4: what champions can do SHALL CONTINUE TO be there at the first start and without internet.
- SCOUT-026, SCOUT-028: without a change by hand the plans and the abilities SHALL CONTINUE TO be the same.

## Impact

`src/core/traits.ts` (rules and corrections), `src/core/kits.ts` and its loader (kind of damage is not read yet), a new table for the changes (migration), `src/main/service.ts`, a new page, navigation, both languages.

## Risks

- The kind of damage has to be read from the source as well, so the list that comes with the app is made anew once.
- The labels are an opinion. The page says what comes from Riot and what was changed by hand.

## Other spec updates

- `design/screens.md`: SCR-labels with the states "nothing found" and "nothing known about this champion".
- `product/glossary.md`: champion label.

## History

- 2026-12-31 opened as a draft; the boss sees the mockup first
- 2026-12-31 approved: the boss asked for this page, and the preview shows it
