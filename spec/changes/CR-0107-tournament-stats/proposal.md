# CR-0107 Tournament stats

- **Type:** change · **Status:** verified · **Opened:** 2027-01-02
- **Intent:** the second part of Face-off says how both teams play their tournament games, in place of the lanes and strengths worked out from their champions.

## Why

The boss, 2027-01-02: "In face-off the 'lanes and strengths' is basically useless. I think this one could be more tournament related, so we rename to tournament stats, so basically statistics for only tournaments. What lane they usually get ahead the most, Do they play drakes usually, or grubs, do they play splitpush, do they have hyper carry. Stuff like that." And on the mockup: "I like the mockup!! Can u recommend and add more useful facts?"

The mockup is `design/mockups/tournament-stats.html`.

## Affected

- ADDED SCOUT-054 to SCOUT-062.
- MODIFIED SCOUT-026 (CR-0038), SCOUT-039 (CR-0031), POOL-012 (CR-0062), SET-018 (CR-0097).
- REMOVED SCOUT-027 (CR-0019), SCOUT-028 (CR-0023).
- `product/assumptions.md`: A-445 to A-449. `design/screens.md`: SCR-facts.

## Regression guards

- SCOUT-026.S1 to SCOUT-026.S11: the plan of the ten champions SHALL CONTINUE TO rest on what the picks can do and on the lanes, which are worked out as before.
- ASK-002: what the AI gets about both teams SHALL CONTINUE TO be the same.
- STAT-044: the minutes of a game SHALL CONTINUE TO load by themselves when the game is opened.
- SCOUT-025.S3: one team alone SHALL CONTINUE TO be described without the other one.

## Impact

- New: `src/core/tournament.ts`, `src/data/tournament.ts`, `src/main/{tournament,courseLoad,minuteLoad}.ts`, `src/ui/tournament/`, `src/ui/tournament.css`, texts in both languages.
- Gone: `src/ui/analysis/{Lanes,BringsBox,Alone,Card}.tsx` with their texts and styles.
- Changed: `src/core/{analysis,maths}.ts`, `src/data/store.ts`, `src/data/shared/forms.ts` (a game that is passed on also has the numbers of these statistics), `src/main/{comparison,killLoad,strengths}.ts`, `src/ui/pages/Facts.tsx`, `src/ui/teams.ts`.
- Cost: one request to Riot for the minutes of a game, only on a click.

## History

- 2027-01-02 opened and approved: the boss asked for it and likes the mockup
- 2027-01-02 verified
