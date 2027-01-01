# CR-0061 Strong in this patch

- **Type:** change · **Status:** verified · **Opened:** 2026-12-31
- **Intent:** The page Synergies says which champions and pairs are strong right now.

## Why

The boss, 2026-12-31: "I like to have the infos of 'this is OP in this patch'. So while Worlds, Yunara + Lulu, Lucian + Milio and others, and midlane Cassio was OP for example, I like an 'OP or strong' section which shows these infos for that patch. Ideally have patch selection, but only if we have past data as well."

## Regression guards

- SYN-002 to SYN-005: pairs, answers and rules SHALL CONTINUE TO show the same numbers.
- CNTR-001, CNTR-003: the general strength of a champion SHALL CONTINUE TO be worked out from games and wins as before.
- ADR-0003: one request at a time, a pause between them, once per patch.

## Impact

`src/sources/opgg.ts` (more fields of a list that is asked for already), two tables for the numbers of each patch (migration 0023), `src/main/counterLoad.ts`, `src/main/synergies.ts`, `src/ui/synergies/Strong.tsx` (new), `src/ui/pages/Synergies.tsx`, both languages.

## Risks

- OP.GG counts ranked games of everybody. What professionals play at Worlds is another thing and is not in these numbers; the page says "ranked games".

## Other spec updates

- `product/synergies.md`: a line on where the ratings come from.
- `design/screens.md`: SCR-synergies.

## History

- 2026-12-31 opened and approved: asked for by the boss in the feedback after trying the app
- 2027-01-01 verified
