# CR-0019 Team analysis before the draft

- **Type:** change · **Status:** verified · **Opened:** 2026-12-29
- **Intent:** Before the draft the page Overview answers how we win, with which champions, and against what, for one team or two.

## Why

The boss, 2026-12-29: "lets focus on the statical team analysis, so on the part before the draft"; "a recommended win condition, that is a big one"; "you have to put into consideration if it is a blind pick or not"; "I like to get a view on the synergy"; "an overview of playable champs for each player … sort by what you would pick"; "per default just my own team is selected. The tab should allow me to select 2 teams as maximum"; "the facts should be categorised based on those questions". Mockup `design/mockups/analysis.html`, answer: "yeah looks fresh! build it".

## Affected

- **IDs:** ADDED SCOUT-025 to SCOUT-030 · MODIFIED SCOUT-012, SCOUT-023, DRAFT-008
- **Screens:** SCR-facts (page "Overview"), SCR-player

## Regression guards

- SCOUT-013: while games are missing, the page SHALL CONTINUE TO say so and to work with mastery.
- SCOUT-023.S2 and S3: the way back and the tabs of players SHALL CONTINUE TO work.
- DRAFT-001 to DRAFT-017: the draft tool SHALL CONTINUE TO say the same as before for the same data.
- NFR-PERF-001, NFR-ACC-001, NFR-PRIV-001 SHALL CONTINUE TO hold.
- Out of scope stays: no number for the strength of a player or a team, and no prediction who wins (Riot forbids it).

## Risks

- **New source:** what a champion can do comes from Community Dragon, a public copy of the files of Riot's client. No key, no cost, no personal data is sent, only champion numbers are asked for, once for each patch. It asks for one request per second and for Riot's legal line. Assumption A-121, reported to the boss.
- The rules of the plan come from written theory (`notes/2026-12-29-research-win-conditions.md`), not from a measurement. The page says so, and says nothing when the signs are weak.
- The formula behind the value of a champion is being tested at the same time; its constants can change, the page does not.

## Other spec updates

- `design/screens.md`: SCR-facts with four parts, SCR-player with a head in the colour of the team. `tech/architecture.md`: the new source. `product/assumptions.md`: from A-121. Written while building.

## History

- 2026-12-29 opened and approved by the boss with the mockup
- 2026-12-29 made clearer after two reviews of the finished pages: SCOUT-023.S7, SCOUT-026.S3, SCOUT-027.S1, SCOUT-028.S5, SCOUT-030, DRAFT-008.S8 (A-125, A-137); reported to the boss
- 2026-12-29 verified; the boss has not tried it yet
